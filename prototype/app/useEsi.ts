import {useEffect,useMemo,useRef,useState} from 'react';
import {SsoClient} from '../sso.ts';
import type {CharacterClaims} from '../sso.ts';
import {Accounts,assetScope,scopes} from '../accounts.ts';
import {ProductionAssets,blueprintScope,planetScope,jobScope} from '../esi-production-assets.ts';
import type {Revision,BlueprintRecord,Colony,IndustryJob} from '../esi-production-assets.ts';
import {EncryptedVault} from '../session-vault.ts';
import {EsiAssets} from '../esi-transport.ts';
import {loadStations,snapshotFor} from '../esi-stations.ts';
import type {StationBatch,StationCandidate} from '../esi-stations.ts';
import {CharacterData,skillScope,structureScope,overviewScopes} from '../esi-character.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {Inventory} from '../engine.ts';
export const callbackURL='https://evi-industrial.github.io/';
const publicClient='8ff2506aaea3482e98728345619f56d2';
export const sso=new SsoClient(publicClient,callbackURL);
const accounts=new Accounts(new EncryptedVault(),s=>sso.renew(s));
const assets=new EsiAssets((id,force)=>accounts.access(id,force));
const productionAssets=new ProductionAssets((id,force,scope)=>accounts.access(id,force,scope));
export const characterData=new CharacterData((id,force,scope)=>accounts.access(id,force,scope));
const isNext=()=>location.origin==='https://evi-industrial.github.io'&&['/next/','/next/index.html'].includes(location.pathname);
const canConnect=()=>location.origin+location.pathname===callbackURL||isNext();
export function captureCallback():string|null{
 if(!canConnect())return null;
 if(isNext()){const relayed=sessionStorage.getItem('eim.next.callback.v1');sessionStorage.removeItem('eim.next.callback.v1');return relayed;}
 const u=new URL(location.href);
 if(!u.searchParams.has('code')&&!u.searchParams.has('error'))return null;
 const callback=u.href;
 history.replaceState(null,'',callbackURL);
 return callback;
}
export type EsiSelection={characterIds:string[]|null;stationId:string|null};
export function useEsi(catalog:CurrentCatalog,selection:EsiSelection|undefined,callback:string|null){
 const [characters,setCharacters]=useState<CharacterClaims[]>([]),[accountStatus,setAccountStatus]=useState<'loading'|'ready'|'error'>('loading'),[error,setError]=useState(false),[loginPending,setLoginPending]=useState(false),[version,refresh]=useState(0);
 const [batch,setBatch]=useState<StationBatch|null>(null),[status,setStatus]=useState<'idle'|'loading'|'ready'|'error'>('idle'),[skills,setSkills]=useState<Record<string,SkillSummary>>({});
 const [blueprints,setBlueprints]=useState<Record<string,Revision<BlueprintRecord[]>>>({}),[colonies,setColonies]=useState<Record<string,Revision<Colony[]>>>({});
 const [jobs,setJobs]=useState<Record<string,Revision<IndustryJob[]>>>({});
 const [stationNamesLoading,setStationNamesLoading]=useState(false);
 const [batchAuth,setBatchAuth]=useState('');
 const [moduleAuth,setModuleAuth]=useState('');
 const [moduleErrors,setModuleErrors]=useState<Record<string,boolean>>({});
 const stationNames=useRef(new Map<string,{name:string;systemId:number;typeId?:number}>());
 const [observationAt,setObservationAt]=useState<number|null>(null);const [moduleVersion,refreshModules]=useState(0);
 const emptySkills=useMemo(()=>({} as Record<string,SkillSummary>),[]),emptyErrors=useMemo(()=>({} as Record<string,boolean>),[]),emptyStations=useMemo(()=>[] as StationCandidate[],[]);
 const bp=useMemo(()=>new Set([...catalog.recipes.values()].map(r=>r.blueprintId)),[catalog]);
 const enabled=canConnect();
 useEffect(()=>{let alive=true;if(!enabled){setAccountStatus('ready');return;}
  void (async()=>{try{if(callback){try{await accounts.add(await sso.finish(callback,sessionStorage));}catch{if(alive)setError(true);}}const list=await accounts.list();if(alive){setCharacters(list);setAccountStatus('ready');}}catch{if(alive)setAccountStatus('error');}})();
  return()=>{alive=false;};
 },[enabled,callback]);
 const ids=selection?(selection.characterIds??characters.filter(c=>c.scopes.includes(assetScope)).map(c=>c.id)):[],key=[...new Set(ids)].sort().join(',');
 const authKey=characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 const selected=selection!==undefined;
 useEffect(()=>{
  setStationNamesLoading(false);
  if(!enabled||!selected||!key||accountStatus!=='ready'){setStatus('idle');return;}
  const scopeIds=key.split(',');
  if(scopeIds.some(id=>!characters.some(c=>c.id===id&&c.scopes.includes(assetScope)))){setStatus('error');return;}
  const ctrl=new AbortController();setStatus(batch&&batchAuth===authKey&&batch.characters.join(',')===key?'ready':'loading');
  void (async()=>{try{
   const next=await loadStations(assets,scopeIds,bp,ctrl.signal);
   if(ctrl.signal.aborted)return;
   setBatchAuth(authKey);setBatch({...next,stations:next.stations.map(s=>({...s,...stationNames.current.get(s.id)}))});setObservationAt(Date.now());setStatus('ready');
   // Metadata and skills are optional; failure must not turn into zero skills or zero inventory.
   setStationNamesLoading(true);
   const stations=next.stations;
   let cursor=0;
   const resolveNames=async()=>{while(!ctrl.signal.aborted&&cursor<stations.length){const station=stations[cursor++];
     const permitted=station.characterIds.filter(id=>characters.some(c=>c.id===id&&c.scopes.includes(structureScope)));
     const authIds=[...new Set([...permitted,...characters.filter(c=>c.scopes.includes(structureScope)).map(c=>c.id)])];
     if(station.kind==='structure'&&!authIds.length)continue;
     try{const resolved=await characterData.station({...station,characterIds:station.kind==='structure'?authIds:station.characterIds},ctrl.signal);if(ctrl.signal.aborted)continue;if(resolved.name&&resolved.systemId){stationNames.current.set(resolved.id,{name:resolved.name,systemId:resolved.systemId,typeId:resolved.typeId});setBatch(b=>b?{...b,stations:b.stations.map(s=>s.id===resolved.id?{...s,name:resolved.name,systemId:resolved.systemId,typeId:resolved.typeId}:s)}:b);}}catch{}
   }};
   await Promise.all(Array.from({length:Math.min(4,stations.length)},resolveNames));
   if(!ctrl.signal.aborted)setStationNamesLoading(false);

  }catch{if(!ctrl.signal.aborted){setStatus('error');}}})();
  return()=>ctrl.abort();
 },[enabled,selected,key,authKey,accountStatus,bp,version]);
 // Optional reads run independently of inventory and station-name resolution.
 useEffect(()=>{
  if(moduleAuth!==authKey||!selected||!enabled){setSkills({});setBlueprints({});setColonies({});setJobs({});setModuleErrors({});}setModuleAuth(authKey);
  if(!enabled||!selected||accountStatus!=='ready'||!characters.length)return;
  const ctrl=new AbortController(),timers=new Set<ReturnType<typeof setTimeout>>();
  const run=async<T,>(id:string,kind:string,load:()=>Promise<T>,save:(v:T)=>void)=>{
   if(ctrl.signal.aborted)return;
   try{const value=await load();if(ctrl.signal.aborted)return;save(value);setModuleErrors(old=>({...old,[id+':'+kind]:false}));}
   catch{if(ctrl.signal.aborted)return;setModuleErrors(old=>({...old,[id+':'+kind]:true}));}

  };
  // Start separate lanes, each character staggered to avoid a large simultaneous burst.
  const launch=(index:number,work:()=>void)=>{const timer=setTimeout(()=>{timers.delete(timer);if(!ctrl.signal.aborted)work();},index*150);timers.add(timer);};
  characters.forEach((c,i)=>{
   if(c.scopes.includes(skillScope))launch(i,()=>void run(c.id,'skills',()=>characterData.skills(c.id,ctrl.signal),v=>setSkills(old=>({...old,[c.id]:v}))));
   if(c.scopes.includes(blueprintScope))launch(i,()=>void run(c.id,'blueprints',()=>productionAssets.blueprints(c.id,ctrl.signal),v=>setBlueprints(old=>({...old,[c.id]:v}))));
   if(c.scopes.includes(jobScope))launch(i,()=>void run(c.id,'jobs',()=>productionAssets.jobs(c.id,ctrl.signal),v=>setJobs(old=>({...old,[c.id]:v}))));
   if(c.scopes.includes(planetScope))launch(i,()=>void run(c.id,'colonies',()=>productionAssets.colonies(c.id,ctrl.signal),v=>setColonies(old=>({...old,[c.id]:v}))));
  });
  return()=>{ctrl.abort();for(const timer of timers)clearTimeout(timer);};
 },[enabled,selected,authKey,accountStatus,moduleVersion]);
 const validBatch=selected&&enabled&&accountStatus==='ready'&&batch&&batchAuth===authKey&&batch.characters.join(',')===key?batch:null;
 const stationId=selection?.stationId??'';
 // Re-read once the server allows a new asset snapshot; never repeatedly request within a cache window.
 useEffect(()=>{if(!validBatch||status!=='ready'||validBatch.expiresAt<=Date.now())return;const timer=setTimeout(()=>refresh(v=>v+1),Math.min(2147483647,Math.max(1000,validBatch.expiresAt-Date.now()+250)));return()=>clearTimeout(timer);},[validBatch,status]);
 const inventory:Inventory=useMemo(()=>validBatch?snapshotFor(validBatch,stationId,bp,Date.now()):{stationId,quantities:{},status:'unknown'},[validBatch,stationId,bp,observationAt,version]);
 const login=async()=>{if(!enabled||loginPending)return;setLoginPending(true);setError(false);try{const destination=await sso.begin(isNext()?callbackURL:location.href,[...new Set([...scopes,blueprintScope,planetScope,jobScope,...overviewScopes])],sessionStorage);if(isNext()){sessionStorage.setItem('eim.next.flow.v1',new URL(destination).searchParams.get('state')!);}else sessionStorage.removeItem('eim.next.flow.v1');location.assign(destination);}catch{setError(true);setLoginPending(false);}};
 const reload=async()=>{assets.clearCache();productionAssets.clearCache();characterData.clearCache();stationNames.current.clear();setBatch(null);setSkills({});setBlueprints({});setColonies({});setJobs({});try{setCharacters(await accounts.list());refresh(x=>x+1);}catch{setError(true);setAccountStatus('error');}};
 const remove=async(id:string)=>{try{await accounts.remove(id);await reload();}catch{setError(true);}};
 const modulesValid=selected&&enabled&&accountStatus==='ready'&&moduleAuth===authKey;
 const validBlueprints=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(blueprints).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(blueprintScope)))): {},[modulesValid,blueprints,characters]);
 const validJobs=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(jobs).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(jobScope)))): {},[modulesValid,jobs,characters]);
 const validColonies=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(colonies).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(planetScope)))): {},[modulesValid,colonies,characters]);
 return {enabled,characters,accountStatus,error,loginPending,login,remove,reload,refreshVersion:version,refresh:()=>{refresh(x=>x+1);refreshModules(x=>x+1);},status,stationNamesLoading,stations:validBatch?.stations??emptyStations,inventory,moduleErrors:modulesValid?moduleErrors:emptyErrors,skills:modulesValid?skills:emptySkills,blueprints:validBlueprints,jobs:validJobs,colonies:validColonies,scope:validBatch?'esi:'+key+':'+stationId:null,observedAt:validBatch?observationAt:null,inventoryExpiresAt:validBatch?.expiresAt??null};
}
