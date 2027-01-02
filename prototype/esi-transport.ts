import {cacheExpiry} from './esi-cache.ts';
import {guardedEsiFetch,sharedEsiBudget} from './esi-budget.ts';
import type { Asset, AssetPage, CharacterAssets } from './esi-inventory.ts';
import {buildAssetSnapshot} from './esi-inventory.ts';
export type Fetcher=typeof fetch;
export type AccessProvider=(characterId:string,renew:boolean)=>Promise<string>;
const ESI='https://esi.evetech.net';
const validId=(s:string)=>/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s));
export class EsiFailure extends Error {
  readonly kind:'auth'|'rate'|'network'|'response'|'revision'|'cancelled';
  readonly retryAt?:number;readonly httpStatus?:number;
  constructor(kind:EsiFailure['kind'],retryAt?:number,httpStatus?:number){super('ESI '+kind);this.name='EsiFailure';this.kind=kind;this.retryAt=retryAt;this.httpStatus=httpStatus;}
}
// Transport only. Tokens remain in the authorization provider; do not persist or log them here.
export class EsiAssets {
  private blockedUntil=0;
  private readonly pageCache=new Map<string,AssetPage>();
  clearCache(){this.pageCache.clear();}
  private readonly access:AccessProvider;
  private readonly fetcher:Fetcher;
  private readonly clock:()=>number;
  private readonly compatibilityDate:string;
  constructor(access:AccessProvider,fetcher:Fetcher=guardedEsiFetch,clock=Date.now,compatibilityDate='2026-12-23'){this.access=access;this.fetcher=fetcher;this.clock=clock;this.compatibilityDate=compatibilityDate;}
  private async getPage(id:string,page:number,signal?:AbortSignal):Promise<AssetPage>{
    if(signal?.aborted)throw new EsiFailure('cancelled');
    const key=id+':'+page,cached=this.pageCache.get(key);if(cached&&cached.expiresAt>this.clock())return cached;
    if(this.clock()<this.blockedUntil)throw new EsiFailure('rate',this.blockedUntil);
    const url=new URL('/characters/'+id+'/assets/',ESI);
    url.searchParams.set('page',String(page));url.searchParams.set('compatibility_date',this.compatibilityDate);
    url.searchParams.set('user_agent','EVE Industry Manager (https://evi-industrial.github.io/)');
    for(const renew of [false,true]){
      let token:string;
      try{token=await this.access(id,renew);}catch{throw new EsiFailure('auth');}
      if(!token||/[\r\n]/.test(token))throw new EsiFailure('auth');
      if(signal?.aborted)throw new EsiFailure('cancelled');
      if(this.clock()<this.blockedUntil)throw new EsiFailure('rate',this.blockedUntil);
      let r:Response;
      const init:RequestInit={headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal};
      try{r=this.fetcher===guardedEsiFetch?await sharedEsiBudget.fetchTimed(url,init,25000):await this.fetcher(url,{...init,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)});}catch{if(signal?.aborted)throw new EsiFailure('cancelled');const delay=this.fetcher===guardedEsiFetch?sharedEsiBudget.retryDelay():0;if(delay>0)throw new EsiFailure('rate',this.clock()+delay);throw new EsiFailure('network');}
      if(r.status===401&&!renew)continue;
      if(r.status===401||r.status===403)throw new EsiFailure('auth',undefined,r.status);
      if(r.status===420||r.status===429){
        const retry=r.headers.get('retry-after'),reset=r.headers.get('x-esi-error-limit-reset');
        const seconds=retry!==null?Number(retry):reset!==null?Number(reset):NaN;
        const date=retry===null?NaN:Date.parse(retry);
        const until=Number.isFinite(seconds)&&seconds>=0?this.clock()+Math.max(1,seconds)*1000:Number.isFinite(date)?Math.max(this.clock()+1000,date):this.clock()+60000;
        this.blockedUntil=Math.max(this.blockedUntil,until);throw new EsiFailure('rate',this.blockedUntil,r.status);
      }
      if(!r.ok)throw new EsiFailure('response',undefined,r.status);
      const pages=Number(r.headers.get('x-pages')),lastModified=r.headers.get('last-modified')??'',expiresAt=cacheExpiry(r.headers,this.clock());
      if(!Number.isSafeInteger(pages)||pages<1||pages>10000||!Number.isFinite(Date.parse(lastModified))||!Number.isFinite(expiresAt))throw new EsiFailure('revision');
      let assets:unknown;try{assets=await r.json();}catch{throw new EsiFailure('response');}
      if(!Array.isArray(assets)||assets.some(x=>!x||typeof x!=='object'))throw new EsiFailure('response');
      const result={page,pages,lastModified,expiresAt,assets:assets as Asset[]};if(expiresAt>this.clock())this.pageCache.set(key,result);return result;
    }
    throw new EsiFailure('auth');
  }
  async character(id:string,signal?:AbortSignal):Promise<CharacterAssets>{
    if(!validId(id))throw new EsiFailure('response');
    const first=await this.getPage(id,1,signal);
    if(first.expiresAt<=this.clock())throw new EsiFailure('revision');
    const pages=[first];
    // Small sequential batches deliberately avoid flooding ESI and stop on the first inconsistent revision.
    for(let p=2;p<=first.pages;p++){
      if(this.clock()>=first.expiresAt)throw new EsiFailure('revision');
      const next=await this.getPage(id,p,signal);
      if(next.pages!==first.pages||next.lastModified!==first.lastModified||next.expiresAt<=this.clock())throw new EsiFailure('revision');
      pages.push(next);
    }
    if(signal?.aborted)throw new EsiFailure('cancelled');
    return {characterId:id,pages};
  }
  async station(stationId:string,characters:readonly string[],blueprints:ReadonlySet<number>,signal?:AbortSignal){
    if(!validId(stationId)||!characters.length||characters.some(id=>!validId(id)))throw new EsiFailure('response');
    const ids=[...new Set(characters)].sort(),responses:CharacterAssets[]=[];
    for(const id of ids)responses.push(await this.character(id,signal));
    if(signal?.aborted)throw new EsiFailure('cancelled');
    return buildAssetSnapshot(stationId,ids,responses,blueprints,this.clock());
  }
}
// Only the newest selection may publish a result. Invalidating a selection aborts old transport.
export class LatestInventory {
  private generation=0;private controller:AbortController|null=null;
  cancel(){this.generation++;this.controller?.abort();this.controller=null;}
  async load<T>(work:(signal:AbortSignal)=>Promise<T>,publish:(value:T)=>void,fail:(error:unknown)=>void){
    this.cancel();const generation=this.generation,controller=new AbortController();this.controller=controller;
    try{const result=await work(controller.signal);if(generation===this.generation&&!controller.signal.aborted)publish(result);}
    catch(error){if(generation===this.generation&&!controller.signal.aborted)fail(error);}
    finally{if(generation===this.generation)this.controller=null;}
  }
}
