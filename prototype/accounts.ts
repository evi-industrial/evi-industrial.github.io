import type {Session,CharacterClaims} from './sso.ts';
import {validateSessions,vaultName} from './session-vault.ts';
import type {Vault} from './session-vault.ts';
export type Locker=<T>(work:()=>Promise<T>)=>Promise<T>;
export const assetScope='esi-assets.read_assets.v1';
export const scopes=[assetScope,'esi-universe.read_structures.v1','esi-skills.read_skills.v1','esi-characters.read_blueprints.v1','esi-planets.manage_planets.v1'] as const;
export const browserLock:Locker=async work=>{if(!navigator.locks)throw Error('Browser account lock unavailable');return navigator.locks.request(vaultName,work);};
const claims=(s:Session):CharacterClaims=>({id:s.id,name:s.name,scopes:[...s.scopes],expires:s.expires});
export class Accounts{
 private readonly vault:Vault;private readonly lock:Locker;private readonly renew:(s:Session)=>Promise<Session>;private readonly clock:()=>number;
 constructor(vault:Vault,renew:(s:Session)=>Promise<Session>,lock:Locker=browserLock,clock=Date.now){this.vault=vault;this.renew=renew;this.lock=lock;this.clock=clock;}
 async list(){return this.lock(async()=>validateSessions(await this.vault.read()).map(claims));}
 async add(session:Session){return this.lock(async()=>{const all=validateSessions(await this.vault.read());const s=validateSessions([session])[0];await this.vault.write([...all.filter(a=>a.id!==s.id),s]);return claims(s);});}
 async remove(id:string){return this.lock(async()=>{const all=validateSessions(await this.vault.read());await this.vault.write(all.filter(a=>a.id!==id));});}
 async access(id:string,force=false,scope=assetScope){return this.lock(async()=>{
  const all=validateSessions(await this.vault.read());const old=all.find(s=>s.id===id);
  if(!old||!old.scopes.includes(scope))throw Error('Missing character authorization');
  if(!force&&old.expires>this.clock()+90000)return old.access;
  const fresh=validateSessions([await this.renew(old)])[0];
  if(fresh.id!==id||!fresh.scopes.includes(scope)||fresh.expires<=this.clock())throw Error('Renewed authorization invalid');
  // Persist rotated refresh token before returning access. Never overwrite a corrupt vault.
  await this.vault.write(all.map(s=>s.id===id?fresh:s));return fresh.access;
 });}
}
