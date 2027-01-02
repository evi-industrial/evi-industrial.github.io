import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {characterData} from './useEsi.ts';
import {locationScope,searchScope,structureScope} from '../esi-character.ts';
import {mergeStations,stationCandidate} from '../esi-stations.ts';
import type {StationCandidate} from '../esi-stations.ts';
import type {CharacterClaims} from '../sso.ts';
import type {BlueprintRecord,IndustryJob,Revision} from '../esi-production-assets.ts';
import {mapConcurrent} from '../concurrent.ts';

export type FacilityActivity='manufacturing'|'reaction'|'reprocessing';
type Props={activity:FacilityActivity;enabled:boolean;active:boolean;characters:readonly CharacterClaims[];assets:readonly StationCandidate[];blueprints:Readonly<Record<string,Revision<BlueprintRecord[]>>>;jobs:Readonly<Record<string,Revision<IndustryJob[]>>>;saved:readonly (string|null|undefined)[];pilot?:string;refresh:number};
export function useIndustrialStations({activity,enabled,active,characters,assets,blueprints,jobs,saved,pilot,refresh}:Props){
 const auth=JSON.stringify(characters.map(c=>[c.id,[...c.scopes].sort()]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
 const [state,setState]=useState<{auth:string;stations:StationCandidate[]}>({auth:'',stations:[]});
 const [searchResults,setSearchResults]=useState<{auth:string;byActivity:Partial<Record<FacilityActivity,StationCandidate[]>>}>({auth:'',byActivity:{}});
 const [searching,setSearching]=useState(false),[outcome,setOutcome]=useState<'idle'|'found'|'empty'|'error'|'partial'>('idle');
 const searchAbort=useRef<AbortController|null>(null),pullAbort=useRef<AbortController|null>(null),attempted=useRef(new Set<string>());
 const [pulling,setPulling]=useState(false),[pullError,setPullError]=useState(false);
 const [discoveryVersion,setDiscoveryVersion]=useState(0),[discovering,setDiscovering]=useState(false),[discoveryError,setDiscoveryError]=useState(false);
 const refreshStations=()=>{if(!enabled||!characters.length||discovering)return;attempted.current.clear();setDiscoveryVersion(v=>v+1);};
 const current=useMemo(()=>enabled&&state.auth===auth?state.stations:[],[enabled,state,auth]);
 const scoped=useMemo(()=>enabled&&searchResults.auth===auth?searchResults.byActivity:{},[enabled,auth,searchResults]);
 const stations=useMemo(()=>mergeStations(assets,current,...Object.values(scoped)),[assets,current,scoped]);
 const activityStations=useMemo(()=>mergeStations(assets,current,scoped[activity]??[]),[assets,current,scoped,activity]);
 const permitted=useMemo(()=>characters.filter(c=>c.scopes.includes(structureScope)).map(c=>c.id),[characters]);
 const canSearch=characters.some(c=>c.scopes.includes(searchScope)&&c.scopes.includes(structureScope));
 const publish=useCallback((list:readonly StationCandidate[])=>{if(!list.length)return;setState(old=>({auth,stations:mergeStations(old.auth===auth?old.stations:[],list)}));},[auth]);
 const resolve=useCallback((s:StationCandidate,signal:AbortSignal)=>characterData.station({...s,characterIds:s.kind==='structure'?[...new Set([...s.characterIds.filter(id=>permitted.includes(id)),...permitted])]:s.characterIds},signal).then(result=>({...result,characterIds:s.characterIds})),[permitted]);
 useEffect(()=>{attempted.current.clear();searchAbort.current?.abort();pullAbort.current?.abort();setSearching(false);setPulling(false);setPullError(false);setDiscovering(false);setDiscoveryError(false);setOutcome('idle');return()=>{searchAbort.current?.abort();pullAbort.current?.abort();};},[auth,enabled,refresh,activity]);
 const evidence=useMemo(()=>{
  const list:StationCandidate[]=[];const add=(id:string,owner?:string)=>{const s=stationCandidate(id,owner?[owner]:[]);if(s)list.push(s);};
  for(const id of saved)if(id)add(id);
  for(const [id,r] of Object.entries(blueprints))if(r.expiresAt>Date.now()&&characters.some(c=>c.id===id))for(const b of r.data)if(b.flag==='Hangar')add(String(b.locationId),id);
  for(const [id,r] of Object.entries(jobs))if(r.expiresAt>Date.now()&&characters.some(c=>c.id===id))for(const j of r.data)if(j.facilityId&&(j.status==='active'||j.status==='paused'||j.status==='ready'))add(String(j.facilityId),id);
  return mergeStations(list);
 },[saved.join(','),blueprints,jobs,auth]);
 const evidenceKey=JSON.stringify(evidence);
 useEffect(()=>{
  if(!enabled||!characters.length)return;
  const ctrl=new AbortController();
  // Read saved facilities even outside Settings; broader discovery only on the industrial settings view.
  const known=new Set(stations.filter(s=>s.name&&s.systemId!==null).map(s=>s.id));
  const candidates=active?mergeStations(evidence,assets,current):evidence.filter(s=>saved.includes(s.id));
  publish(candidates);const missing=candidates.filter(s=>!known.has(s.id)&&!attempted.current.has('id:'+s.id)).slice(0,40);
  const locationPilots=characters.filter(c=>c.scopes.includes(locationScope)&&(active||c.id===pilot)&&!attempted.current.has('location:'+c.id));
  let failed=false;const hasWork=missing.length+locationPilots.length>0;setDiscovering(hasWork);if(hasWork)setDiscoveryError(false);
  void Promise.all([mapConcurrent(missing,2,async s=>{try{const found=await resolve(s,ctrl.signal);if(!ctrl.signal.aborted){attempted.current.add('id:'+s.id);publish([found]);}}catch{if(!ctrl.signal.aborted){attempted.current.add('id:'+s.id);failed=true;}}}),
   mapConcurrent(locationPilots,2,async c=>{try{const loc=await characterData.location(c.id,ctrl.signal);if(ctrl.signal.aborted)return;attempted.current.add('location:'+c.id);const s=loc.stationId?stationCandidate(loc.stationId,[c.id]):null;if(s){publish([{...s,name:loc.stationName,systemId:loc.systemId,...(loc.stationTypeId?{typeId:loc.stationTypeId}:{})}]);if(!loc.stationName)failed=true;}}catch{if(!ctrl.signal.aborted){attempted.current.add('location:'+c.id);failed=true;}}})]).catch(()=>{failed=true;}).finally(()=>{if(!ctrl.signal.aborted){setDiscovering(false);if(hasWork)setDiscoveryError(failed);}});
  return()=>ctrl.abort();
 },[enabled,active,auth,evidenceKey,assets,refresh,pilot,resolve,publish,discoveryVersion]);
 const search=async(query:string)=>{
  const q=query.trim();if(!enabled||!q||searching)return;
  searchAbort.current?.abort();const ctrl=new AbortController();searchAbort.current=ctrl;setSearching(true);setOutcome('idle');
  try{
   let candidates:StationCandidate[]=[];let failures=0;
   const direct=stationCandidate(q);
   if(direct)candidates=[direct];
   else{
    if(q.length<3||q.length>100||!canSearch)throw Error('Search unavailable');
    const pilots=characters.filter(c=>c.scopes.includes(searchScope)&&c.scopes.includes(structureScope)).sort((a,b)=>Number(b.id===pilot)-Number(a.id===pilot));
    const results=await mapConcurrent(pilots,2,async c=>{try{return await characterData.searchStations(c.id,q,ctrl.signal);}catch{failures++;return [];}});
    candidates=mergeStations(...results);if(failures===pilots.length)throw Error('Search unavailable');
   }
   if(ctrl.signal.aborted)return;
   const truncated=candidates.length>40;let found=0;await mapConcurrent(candidates.slice(0,40),2,async s=>{
    const existing=stations.find(n=>n.id===s.id&&n.name&&n.systemId!==null);
    try{const result=existing??await resolve(s,ctrl.signal);if(!ctrl.signal.aborted){setSearchResults(old=>({auth,byActivity:{...(old.auth===auth?old.byActivity:{}),[activity]:mergeStations(old.auth===auth?old.byActivity[activity]??[]:[],[result])}}));found++;}}catch{failures++;}
   });
   if(!ctrl.signal.aborted)setOutcome(truncated||failures?(found?'partial':'error'):found?'found':'empty');
  }catch{if(!ctrl.signal.aborted)setOutcome('error');}finally{if(!ctrl.signal.aborted)setSearching(false);}
 };
 const pullStation=async(id:string|undefined)=>{
  if(!enabled||pulling)return;if(!id){refreshStations();return;}const candidate=stations.find(s=>s.id===id)??stationCandidate(id);if(!candidate)return;
  pullAbort.current?.abort();const ctrl=new AbortController();pullAbort.current=ctrl;setPulling(true);setPullError(false);
  try{const result=await resolve(candidate,ctrl.signal);if(!ctrl.signal.aborted)publish([result]);}catch{if(!ctrl.signal.aborted)setPullError(true);}finally{if(!ctrl.signal.aborted)setPulling(false);}
 };
 return {stations,activityStations,search,searching,outcome,canSearch,pullStation,pulling,pullError,refreshStations,discovering,discoveryError};
}
