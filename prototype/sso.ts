// Browser public-client authorization. No credentials, token storage or redirects executed at import.
const origin='https://login.eveonline.com';
const enc=new TextEncoder(),dec=new TextDecoder();
const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const bytes=(s:string)=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid token encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));};
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
type Pending={state:string;verifier:string;created:number;redirect:string;clientId:string};
type SessionStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Jwk=JsonWebKey & {kid?:string;alg?:string};
export type CharacterClaims={id:string;name:string;scopes:string[];expires:number};
export type Session=CharacterClaims & {access:string;refresh:string};
export const ssoPendingKey='eim.sso.pending.v1';
function trustedEndpoint(value:unknown):string{
 if(typeof value!=='string')throw Error('Invalid SSO endpoint');
 const url=new URL(value);
 if(url.origin!==origin||url.username||url.password||url.hash)throw Error('Untrusted SSO endpoint');
 return url.href;
}
export async function validateAccess(jwt:string,clientId:string,keys:readonly Jwk[],now=Date.now()):Promise<CharacterClaims>{
 const p=jwt.split('.');if(p.length!==3)throw Error('Invalid token');
 const header=JSON.parse(dec.decode(bytes(p[0]))),claim=JSON.parse(dec.decode(bytes(p[1])));
 if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Unsupported token signature');
 const matching=keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 if(matching.length!==1)throw Error('Signing key unavailable');
 const key=await crypto.subtle.importKey('jwk',matching[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(p[2]),enc.encode(p[0]+'.'+p[1])))throw Error('Invalid signature');
 if(!['https://login.eveonline.com/','https://login.eveonline.com','login.eveonline.com'].includes(claim.iss)||!Array.isArray(claim.aud)||!claim.aud.includes(clientId)||!claim.aud.includes('EVE Online')||!Number.isFinite(claim.exp)||claim.exp*1000<=now||(claim.nbf!==undefined&&(!Number.isFinite(claim.nbf)||claim.nbf*1000>now)))throw Error('Invalid token claims');
 const id=/^CHARACTER:EVE:([1-9]\d*)$/.exec(claim.sub??'')?.[1];
 if(!id||!Number.isSafeInteger(Number(id))||!Array.isArray(claim.scp)||claim.scp.some((s:unknown)=>typeof s!=='string'))throw Error('Invalid character claims');
 return {id,name:typeof claim.name==='string'?claim.name:id,scopes:claim.scp,expires:claim.exp*1000};
}
export class SsoClient {
 private readonly clientId:string;private readonly redirect:string;private readonly fetcher:typeof fetch;private readonly clock:()=>number;
 constructor(clientId:string,redirect:string,fetcher:typeof fetch=globalThis.fetch.bind(globalThis),clock=Date.now){
  const url=new URL(redirect);if(!clientId||url.protocol!=='https:'||url.search||url.hash||url.username||url.password)throw Error('Invalid SSO configuration');
  this.clientId=clientId;this.redirect=url.href;this.fetcher=fetcher;this.clock=clock;
 }
 private async json(url:string,init?:RequestInit){
  const r=await this.fetcher(trustedEndpoint(url),{...init,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('SSO request failed: '+r.status);return await r.json();
 }
 private async metadata(){const m=await this.json(origin+'/.well-known/oauth-authorization-server');return {authorize:trustedEndpoint(m.authorization_endpoint),token:trustedEndpoint(m.token_endpoint),jwks:trustedEndpoint(m.jwks_uri)};}
 async begin(current:string,scopes:readonly string[],storage:SessionStorage):Promise<string>{
  const url=new URL(current);if(url.origin+url.pathname!==this.redirect||url.search||url.hash)throw Error('Use registered callback page');
  if(!scopes.length||scopes.some(s=>!/^esi-[a-z0-9_.-]+$/.test(s)))throw Error('Invalid scopes');
  const m=await this.metadata(),state=random(),verifier=random(),challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
  const pending:Pending={state,verifier,created:this.clock(),redirect:this.redirect,clientId:this.clientId};
  storage.setItem(ssoPendingKey,JSON.stringify(pending));
  const dest=new URL(m.authorize);dest.search=new URLSearchParams({response_type:'code',client_id:this.clientId,redirect_uri:this.redirect,scope:[...new Set(scopes)].join(' '),state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
  return dest.href;
 }
 private async exchange(endpoint:string,jwks:string,params:Record<string,string>,old?:Session):Promise<Session>{
  const token=await this.json(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params)});
  if(typeof token.access_token!=='string')throw Error('Missing access token');
  const keyset=await this.json(jwks);if(!Array.isArray(keyset.keys))throw Error('Invalid SSO keyset');
  const claim=await validateAccess(token.access_token,this.clientId,keyset.keys,this.clock());
  if(old&&old.id!==claim.id)throw Error('Refresh belongs to different character');
  const refresh=token.refresh_token??old?.refresh;if(typeof refresh!=='string'||!refresh)throw Error('Missing refresh token');
  return {...claim,access:token.access_token,refresh};
 }
 async finish(callback:string,storage:SessionStorage):Promise<Session>{
  const url=new URL(callback);
  if(url.origin+url.pathname!==this.redirect||url.hash)throw Error('Incorrect callback');
  const raw=storage.getItem(ssoPendingKey);storage.removeItem(ssoPendingKey);
  const p=raw?JSON.parse(raw) as Pending:null;
  const code=url.searchParams.get('code');
  if(!p||p.clientId!==this.clientId||p.redirect!==this.redirect||!Number.isFinite(p.created)||p.created>this.clock()||this.clock()-p.created>1200000||typeof p.state!=='string'||!p.state||url.searchParams.getAll('state').length!==1||url.searchParams.get('state')!==p.state||typeof p.verifier!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(p.verifier)||url.searchParams.has('error')||url.searchParams.getAll('code').length!==1||!code)throw Error('Invalid or expired authorization');
  const m=await this.metadata();return this.exchange(m.token,m.jwks,{grant_type:'authorization_code',code,code_verifier:p.verifier,client_id:this.clientId,redirect_uri:this.redirect});
 }
 async renew(old:Session):Promise<Session>{
  const m=await this.metadata();return this.exchange(m.token,m.jwks,{grant_type:'refresh_token',refresh_token:old.refresh,client_id:this.clientId},old);
 }
}
