import {cacheExpiry} from './esi-cache.ts';
import {guardedEsiFetch,sharedEsiBudget} from './esi-budget.ts';
export const blueprintScope='esi-characters.read_blueprints.v1',planetScope='esi-planets.manage_planets.v1';
export const jobScope='esi-industry.read_character_jobs.v1';
export type IndustryJob={id:number;blueprintId:number;activityId?:number;facilityId?:number;status:'active'|'paused'|'ready'|'cancelled'|'delivered'|'reverted'};
export function readJobs(raw:unknown):IndustryJob[]{if(!Array.isArray(raw))throw Error('Invalid jobs');const seen=new Set<number>();return raw.map(j=>{if(!j||!int(j.job_id,1)||seen.has(j.job_id)||!int(j.blueprint_id,1)||!['active','paused','ready','cancelled','delivered','reverted'].includes(j.status))throw Error('Invalid job');seen.add(j.job_id);return {id:j.job_id,blueprintId:j.blueprint_id,...(int(j.activity_id,1)?{activityId:j.activity_id}:{}),...(int(j.facility_id,1)?{facilityId:j.facility_id}:{}),status:j.status};});}
export type BlueprintRecord={id:number;typeId:number;locationId:number;flag:string;quantity:number;runs:number;me:number;te:number};
export type Colony={planetId:number;systemId:number;pins:number;level:number;type:string};
export type Revision<T>={data:T;expiresAt:number};
type Access=(id:string,force:boolean,scope:string)=>Promise<string>;
const int=(n:unknown,min:number,max=Number.MAX_SAFE_INTEGER):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export function readBlueprints(raw:unknown):BlueprintRecord[]{
 if(!Array.isArray(raw))throw Error('Invalid blueprint response');
 const seen=new Set<number>();
 return raw.map(b=>{
  if(!b||!int(b.item_id,1)||seen.has(b.item_id)||!int(b.type_id,1)||!int(b.location_id,1)||typeof b.location_flag!=='string'||!int(b.quantity,-2)||b.quantity===0||!int(b.runs,-1)||!int(b.material_efficiency,0,10)||!int(b.time_efficiency,0,20)||(b.quantity===-2?b.runs<0:b.runs!==-1))throw Error('Invalid blueprint record');
  seen.add(b.item_id);return {id:b.item_id,typeId:b.type_id,locationId:b.location_id,flag:b.location_flag,quantity:b.quantity,runs:b.runs,me:b.material_efficiency,te:b.time_efficiency};
 });
}
export function readColonies(raw:unknown):Colony[]{
 if(!Array.isArray(raw))throw Error('Invalid colony response');
 const seen=new Set<number>();
 return raw.map(p=>{if(!p||!int(p.planet_id,1)||seen.has(p.planet_id)||!int(p.solar_system_id,1)||!int(p.num_pins,0)||!int(p.upgrade_level,0,5)||typeof p.planet_type!=='string')throw Error('Invalid colony');seen.add(p.planet_id);return {planetId:p.planet_id,systemId:p.solar_system_id,pins:p.num_pins,level:p.upgrade_level,type:p.planet_type};});
}
export class ProductionAssets{
 private blockedUntil=0;
 private readonly cache=new Map<string,{raw:unknown[];expiresAt:number}>();
 clearCache(){this.cache.clear();}
 private readonly access:Access;private readonly fetcher:typeof fetch;private readonly clock:()=>number;
 constructor(access:Access,fetcher:typeof fetch=guardedEsiFetch,clock:()=>number=Date.now){this.access=access;this.fetcher=fetcher;this.clock=clock;}
 private async load(id:string,route:'blueprints'|'planets'|'industry/jobs',scope:string,signal?:AbortSignal){
  if(!/^[1-9]\d*$/.test(id)||!int(Number(id),1))throw Error('Invalid character');
  const key=id+':'+route,cached=this.cache.get(key);if(!signal?.aborted&&cached&&cached.expiresAt>this.clock())return cached;
  const pages:unknown[]=[];let count=1,stamp='',expires=Infinity;
  for(let page=1;page<=count;page++){
   if(signal?.aborted||this.clock()<this.blockedUntil||this.clock()>=expires)throw Error('Request paused');
   const u=new URL('/characters/'+id+'/'+route+'/','https://esi.evetech.net');u.searchParams.set('compatibility_date','2026-12-23');u.searchParams.set('user_agent','EVE Industry Manager (https://evi-industrial.github.io/)');if(route==='blueprints')u.searchParams.set('page',String(page));if(route==='industry/jobs')u.searchParams.set('include_completed','false');
   let response:Response|undefined;
   for(const force of [false,true]){const token=await this.access(id,force,scope);if(signal?.aborted||!token||/[\r\n]/.test(token))throw Error('Invalid authorization');
    const init:RequestInit={headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal};
    response=this.fetcher===guardedEsiFetch?await sharedEsiBudget.fetchTimed(u,init,25000):await this.fetcher(u,{...init,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)});
    if(response.status!==401||force)break;
   }
   const r=response!;
   if(r.status===420||r.status===429){const h=r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset'),n=h===null?NaN:Number(h),date=h===null?NaN:Date.parse(h);this.blockedUntil=Number.isFinite(n)&&n>=0?this.clock()+Math.max(n,1)*1000:Number.isFinite(date)?Math.max(this.clock()+1000,date):this.clock()+60000;throw Error('Rate limited');}
   if(!r.ok)throw Error('Production data unavailable');
   const end=cacheExpiry(r.headers,this.clock()),modified=r.headers.get('last-modified')??'',n=route==='blueprints'?Number(r.headers.get('x-pages')):1;
   if(!int(n,1,10000)||!Number.isFinite(end)||end<=this.clock()||route==='blueprints'&&!Number.isFinite(Date.parse(modified)))throw Error('Invalid revision');
   if(page===1){count=n;stamp=modified;}else if(n!==count||stamp!==modified)throw Error('Mixed revisions');
   expires=Math.min(expires,end);
   const raw:unknown=await r.json();if(!Array.isArray(raw))throw Error('Invalid data');pages.push(...raw);
  }
  if(signal?.aborted||expires<=this.clock())throw Error('Expired revision');
  const result={raw:pages,expiresAt:expires};this.cache.set(key,result);return result;
 }
 async blueprints(id:string,signal?:AbortSignal):Promise<Revision<BlueprintRecord[]>>{const r=await this.load(id,'blueprints',blueprintScope,signal);return {data:readBlueprints(r.raw),expiresAt:r.expiresAt};}
 async jobs(id:string,signal?:AbortSignal):Promise<Revision<IndustryJob[]>>{const r=await this.load(id,'industry/jobs',jobScope,signal);return {data:readJobs(r.raw),expiresAt:r.expiresAt};}
 async colonies(id:string,signal?:AbortSignal):Promise<Revision<Colony[]>>{const r=await this.load(id,'planets',planetScope,signal);return {data:readColonies(r.raw),expiresAt:r.expiresAt};}
}
// Ownership evidence, not availability: an installed or reserved blueprint cannot be assumed free.
export function stationBlueprints(records:readonly BlueprintRecord[],typeId:number,stationId:string){
 return records.filter(b=>b.typeId===typeId&&String(b.locationId)===stationId&&b.flag==='Hangar');
}
