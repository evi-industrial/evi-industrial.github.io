import {cacheExpiry} from './esi-cache.ts';
import {guardedEsiFetch,sharedEsiBudget} from './esi-budget.ts';
import {readColonyLayout} from './colony-monitor.ts';
import type {ColonyObservation} from './colony-monitor.ts';
import type {AccessProvider} from './esi-transport.ts';
import type {StationCandidate} from './esi-stations.ts';
type ScopedAccess=(id:string,force:boolean,scope:string)=>Promise<string>;
export const searchScope='esi-search.search_structures.v1';
export const skillScope='esi-skills.read_skills.v1',structureScope='esi-universe.read_structures.v1';
export const locationScope='esi-location.read_location.v1',shipScope='esi-location.read_ship_type.v1',walletScope='esi-wallet.read_character_wallet.v1',implantScope='esi-clones.read_implants.v1';
export const overviewScopes=[locationScope,shipScope,walletScope,implantScope] as const;
export type Affiliation={corporationId:number;corporationName:string|null;allianceId:number|null;allianceName:string|null};
export type CharacterLocation={systemId:number;systemName:string|null;docked:boolean;stationName:string|null;stationTypeId:number|null;stationId?:string};
export type CharacterOverview={identity?:Affiliation;location?:CharacterLocation;ship?:number;shipName?:string;wallet?:number;implants?:number[]};
export type SkillSummary={accounting?:number;skillExpiresAt?:number;industry:number;advancedIndustry:number;reactions:number;interplanetaryConsolidation:number;manufacturingSlots?:number;reactionSlots?:number;planetology?:number;advancedPlanetology?:number};
const safe=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function activeSkills(raw:unknown):SkillSummary{
 const skills=(raw as {skills?:unknown})?.skills;if(!Array.isArray(skills))throw Error('Invalid skills');
 const map=new Map<number,number>();
 for(const s of skills){if(!s||!safe(s.skill_id)||map.has(s.skill_id)||!Number.isInteger(s.active_skill_level)||s.active_skill_level<0||s.active_skill_level>5)throw Error('Invalid skill record');map.set(s.skill_id,s.active_skill_level);}
 return {accounting:map.get(16622)??0,industry:map.get(3380)??0,advancedIndustry:map.get(3388)??0,reactions:map.get(45746)??0,interplanetaryConsolidation:map.get(2495)??0,planetology:map.get(2406)??0,advancedPlanetology:map.get(2403)??0,manufacturingSlots:1+(map.get(3387)??0)+(map.get(24625)??0),reactionSlots:(map.get(45746)??0)>0?1+(map.get(45748)??0)+(map.get(45749)??0):0};
}
export class StationNameError extends Error{readonly reason:'permission'|'retry';constructor(reason:'permission'|'retry'){super(reason==='permission'?'Station name access unavailable':'Station name lookup failed');this.reason=reason;}}
export class CharacterData{
 private readonly access:ScopedAccess;private readonly fetcher:typeof fetch;private blockedUntil=0;private readonly publicNames=new Map<string,{name:string;expiresAt:number}>();private readonly responses=new Map<string,{response:Response;expiresAt:number;observedAt:number}>();private readonly observations=new WeakMap<Response,{expiresAt:number;observedAt:number}>();private generation=0;
 clearCache(){this.generation++;this.responses.clear();this.publicNames.clear();}
 constructor(access:ScopedAccess,fetcher:typeof fetch=guardedEsiFetch){this.access=access;this.fetcher=fetcher;}
 private async request(path:string,signal?:AbortSignal,auth?:{id:string;scope:string}){
  if(signal?.aborted)throw Error('Cancelled');const key=(auth?auth.id+':'+auth.scope:'public')+':'+path,cached=this.responses.get(key),generation=this.generation;if(cached&&cached.expiresAt>Date.now()){const clone=cached.response.clone();this.observations.set(clone,cached);return clone;}
  const url=new URL(path,'https://esi.evetech.net');url.searchParams.set('compatibility_date','2026-12-23');url.searchParams.set('user_agent','EVE Industry Manager (https://evi-industrial.github.io/)');
  for(const force of [false,true]){
   if(signal?.aborted||Date.now()<this.blockedUntil)throw Error('Character data paused');
   const headers:Record<string,string>={Accept:'application/json'};
   if(auth)headers.Authorization='Bearer '+await this.access(auth.id,force,auth.scope);
   if(signal?.aborted)throw Error('Cancelled');
   const init:RequestInit={headers,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal};
   const r=this.fetcher===guardedEsiFetch?await sharedEsiBudget.fetchTimed(url,init,25000):await this.fetcher(url,{...init,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)});
   if(r.status===401&&auth&&!force)continue;
   if(r.status===420||r.status===429){const raw=r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset'),seconds=raw===null?NaN:Number(raw);this.blockedUntil=Date.now()+(Number.isFinite(seconds)?Math.max(1,seconds):60)*1000;throw Error('Character data rate limited');}
   if(!r.ok)throw Error('Character data HTTP '+r.status);const observedAt=Date.now(),expiry=cacheExpiry(r.headers,observedAt);this.observations.set(r,{observedAt,expiresAt:expiry});if(generation===this.generation&&Number.isFinite(expiry)&&expiry>observedAt){if(this.responses.size>=1000)this.responses.clear();this.responses.set(key,{response:r.clone(),expiresAt:expiry,observedAt});}return r;
  }
  throw Error('Character authorization unavailable');
 }
 private async get(path:string,signal?:AbortSignal,auth?:{id:string;scope:string}){return (await this.request(path,signal,auth)).json();}
 private checkedId(id:string){if(!safe(Number(id))||!/^\d+$/.test(id))throw Error('Invalid character');return id;}
 private async named(path:string,signal?:AbortSignal){const cached=this.publicNames.get(path);if(cached&&cached.expiresAt>Date.now())return cached.name;try{const r=await this.request(path,signal),raw=await r.json();if(typeof raw.name!=='string'||!raw.name)return null;const end=cacheExpiry(r.headers,Date.now());if(this.publicNames.size>500)this.publicNames.clear();this.publicNames.set(path,{name:raw.name,expiresAt:Number.isFinite(end)?end:Date.now()+3600000});return raw.name;}catch{return null;}}
 async identity(id:string,signal?:AbortSignal):Promise<Affiliation>{const raw=await this.get('/characters/'+this.checkedId(id)+'/',signal);if(!safe(raw.corporation_id)||raw.alliance_id!==undefined&&!safe(raw.alliance_id))throw Error('Invalid affiliation');const [corporationName,allianceName]=await Promise.all([this.named('/corporations/'+raw.corporation_id+'/',signal),raw.alliance_id?this.named('/alliances/'+raw.alliance_id+'/',signal):Promise.resolve(null)]);return {corporationId:raw.corporation_id,corporationName,allianceId:raw.alliance_id??null,allianceName};}
 async location(id:string,signal?:AbortSignal):Promise<CharacterLocation>{const raw=await this.get('/characters/'+this.checkedId(id)+'/location/',signal,{id,scope:locationScope});if(!safe(raw.solar_system_id)||raw.station_id!==undefined&&!safe(raw.station_id)||raw.structure_id!==undefined&&!safe(raw.structure_id)||raw.station_id&&raw.structure_id)throw Error('Invalid location');const systemName=await this.named('/universe/systems/'+raw.solar_system_id+'/',signal);let stationName=null,stationTypeId=null;const docked=Boolean(raw.station_id||raw.structure_id);if(docked){try{const structure=Boolean(raw.structure_id),data=await this.get('/universe/'+(structure?'structures/'+raw.structure_id:'stations/'+raw.station_id)+'/',signal,structure?{id,scope:structureScope}:undefined);stationName=typeof data.name==='string'&&data.name?data.name:null;stationTypeId=safe(data.type_id)?data.type_id:null;}catch{/* Docked status remains observed even when metadata is inaccessible. */}}return {systemId:raw.solar_system_id,systemName,docked,stationName,stationTypeId,...(docked?{stationId:String(raw.station_id??raw.structure_id)}:{})};}
 async typeName(id:number,signal?:AbortSignal){if(!safe(id))throw Error('Invalid type');return this.named('/universe/types/'+id+'/',signal);}
 async ship(id:string,signal?:AbortSignal){const raw=await this.get('/characters/'+this.checkedId(id)+'/ship/',signal,{id,scope:shipScope});if(!safe(raw.ship_type_id))throw Error('Invalid ship');return raw.ship_type_id as number;}
 async wallet(id:string,signal?:AbortSignal){const raw=await this.get('/characters/'+this.checkedId(id)+'/wallet/',signal,{id,scope:walletScope});if(typeof raw!=='number'||!Number.isFinite(raw))throw Error('Invalid wallet');return raw;}
 async implants(id:string,signal?:AbortSignal){const raw=await this.get('/characters/'+this.checkedId(id)+'/implants/',signal,{id,scope:implantScope});if(!Array.isArray(raw)||!raw.every(safe))throw Error('Invalid implants');return raw as number[];}
 async colony(id:string,planetId:number,signal?:AbortSignal,systemId?:number,known?:Pick<ColonyObservation,'name'|'systemName'>,onCore?:(value:ColonyObservation)=>void):Promise<ColonyObservation>{if(!safe(planetId))throw Error('Invalid planet');const r=await this.request('/characters/'+this.checkedId(id)+'/planets/'+planetId+'/',signal,{id,scope:'esi-planets.manage_planets.v1'});const pins=readColonyLayout(await r.json()),observedAt=this.observations.get(r)?.observedAt??Date.now(),expires=this.observations.get(r)?.expiresAt??cacheExpiry(r.headers,observedAt);const core:ColonyObservation={name:known?.name??null,systemName:known?.systemName??null,pins,observedAt,expiresAt:Number.isFinite(expires)?expires:observedAt+300000};onCore?.(core);const [name,systemName]=await Promise.all([core.name??this.named('/universe/planets/'+planetId+'/',signal),core.systemName??(safe(systemId)?this.named('/universe/systems/'+systemId+'/',signal):Promise.resolve(null))]);return {...core,name,systemName};}
 async systemInfo(id:number,signal?:AbortSignal){if(!safe(id))throw Error('Invalid system');const raw=await this.get('/universe/systems/'+id+'/',signal);if(typeof raw.name!=='string'||typeof raw.security_status!=='number'||!Number.isFinite(raw.security_status))throw Error('System data unavailable');return {name:raw.name,security:raw.security_status};}
 async searchStations(id:string,query:string,signal?:AbortSignal):Promise<StationCandidate[]>{
  const q=query.trim();if(q.length<3||q.length>100)throw Error('Invalid station query');
  const params=new URLSearchParams({categories:'structure,station',search:q,strict:'false'});
  const raw=await this.get('/characters/'+this.checkedId(id)+'/search/?'+params,signal,{id,scope:searchScope});
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid search response');
  const result:StationCandidate[]=[];
  for(const [key,kind] of [['structure','structure'],['station','station']] as const){
   const values=raw[key]??[];if(!Array.isArray(values)||!values.every(safe))throw Error('Invalid station IDs');
   for(const n of [...new Set<number>(values)])result.push({id:String(n),kind,characterIds:[id],name:null,systemId:null});
  }
  return result;
 }
 async station(s:StationCandidate,signal?:AbortSignal):Promise<StationCandidate>{
  if(!safe(Number(s.id))||!/^\d+$/.test(s.id))throw Error('Invalid station');
  const path='/universe/'+(s.kind==='station'?'stations':'structures')+'/'+s.id+'/';
  let raw;
  if(s.kind==='station')raw=await this.get(path,signal);
  else{for(const id of [...new Set(s.characterIds)]){if(signal?.aborted)throw Error('Cancelled');try{raw=await this.get(path,signal,{id,scope:structureScope});break;}catch(e){if(signal?.aborted||Date.now()<this.blockedUntil)throw e;const message=e instanceof Error?e.message:'';if(!/^(Character data HTTP (401|403|404)|Missing character authorization|Character authorization unavailable|Renewed authorization invalid)$/.test(message))throw new StationNameError('retry');}}if(!raw)throw new StationNameError('permission');}
  const system=raw.system_id??raw.solar_system_id;
  if(typeof raw.name!=='string'||!raw.name||!safe(system))throw Error('Unknown station metadata');
  return {...s,name:raw.name,systemId:system,...(safe(raw.type_id)?{typeId:raw.type_id}:{})};
 }
 async skillsRevision(id:string,signal?:AbortSignal){if(!safe(Number(id))||!/^\d+$/.test(id))throw Error('Invalid character');const r=await this.request('/characters/'+id+'/skills/',signal,{id,scope:skillScope});return {data:activeSkills(await r.json()),expiresAt:this.observations.get(r)?.expiresAt??NaN};}
 async skills(id:string,signal?:AbortSignal){return (await this.skillsRevision(id,signal)).data;}
}
export function assetAccess(access:ScopedAccess):AccessProvider{return (id,force)=>access(id,force,'esi-assets.read_assets.v1');}
