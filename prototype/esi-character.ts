import type {AccessProvider} from './esi-transport.ts';
import type {StationCandidate} from './esi-stations.ts';
type ScopedAccess=(id:string,force:boolean,scope:string)=>Promise<string>;
export const skillScope='esi-skills.read_skills.v1',structureScope='esi-universe.read_structures.v1';
export type SkillSummary={industry:number;advancedIndustry:number;reactions:number;interplanetaryConsolidation:number};
const safe=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function activeSkills(raw:unknown):SkillSummary{
 const skills=(raw as {skills?:unknown})?.skills;if(!Array.isArray(skills))throw Error('Invalid skills');
 const map=new Map<number,number>();
 for(const s of skills){if(!s||!safe(s.skill_id)||map.has(s.skill_id)||!Number.isInteger(s.active_skill_level)||s.active_skill_level<0||s.active_skill_level>5)throw Error('Invalid skill record');map.set(s.skill_id,s.active_skill_level);}
 return {industry:map.get(3380)??0,advancedIndustry:map.get(3388)??0,reactions:map.get(45746)??0,interplanetaryConsolidation:map.get(2495)??0};
}
export class CharacterData{
 private readonly access:ScopedAccess;private readonly fetcher:typeof fetch;private blockedUntil=0;
 constructor(access:ScopedAccess,fetcher:typeof fetch=globalThis.fetch.bind(globalThis)){this.access=access;this.fetcher=fetcher;}
 private async get(path:string,signal?:AbortSignal,auth?:{id:string;scope:string}){
  const url=new URL(path,'https://esi.evetech.net');url.searchParams.set('compatibility_date','2026-12-23');url.searchParams.set('user_agent','EVE Industry Manager (https://evi-industrial.github.io/)');
  for(const force of [false,true]){
   if(signal?.aborted||Date.now()<this.blockedUntil)throw Error('Character data paused');
   const headers:Record<string,string>={Accept:'application/json'};
   if(auth)headers.Authorization='Bearer '+await this.access(auth.id,force,auth.scope);
   if(signal?.aborted)throw Error('Cancelled');
   const timeout=AbortSignal.timeout(25000);
   const r=await this.fetcher(url,{headers,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,timeout]):timeout});
   if(r.status===401&&auth&&!force)continue;
   if(r.status===420||r.status===429){const raw=r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset'),seconds=raw===null?NaN:Number(raw);this.blockedUntil=Date.now()+(Number.isFinite(seconds)?Math.max(1,seconds):60)*1000;throw Error('Character data rate limited');}
   if(!r.ok)throw Error('Character data unavailable');return r.json();
  }
  throw Error('Character authorization unavailable');
 }
 async station(s:StationCandidate,signal?:AbortSignal):Promise<StationCandidate>{
  if(!safe(Number(s.id))||!/^\d+$/.test(s.id))throw Error('Invalid station');
  const path='/universe/'+(s.kind==='station'?'stations':'structures')+'/'+s.id+'/';
  let raw;
  if(s.kind==='station')raw=await this.get(path,signal);
  else{for(const id of [...new Set(s.characterIds)]){if(signal?.aborted)throw Error('Cancelled');try{raw=await this.get(path,signal,{id,scope:structureScope});break;}catch(e){if(signal?.aborted||Date.now()<this.blockedUntil)throw e;}}if(!raw)throw Error('Station name unavailable');}
  const system=raw.system_id??raw.solar_system_id;
  if(typeof raw.name!=='string'||!raw.name||!safe(system))throw Error('Unknown station metadata');
  return {...s,name:raw.name,systemId:system};
 }
 async skills(id:string,signal?:AbortSignal){if(!safe(Number(id))||!/^\d+$/.test(id))throw Error('Invalid character');return activeSkills(await this.get('/characters/'+id+'/skills/',signal,{id,scope:skillScope}));}
}
export function assetAccess(access:ScopedAccess):AccessProvider{return (id,force)=>access(id,force,'esi-assets.read_assets.v1');}
