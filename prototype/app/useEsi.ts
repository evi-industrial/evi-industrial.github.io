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
 const [clock,setClock]=useState(Date.now()),[observationAt,setObservationAt]=useState<number|null>(null);const [moduleVersion,refreshModules]=useState(0);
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
  const ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;setStatus(batch&&batchAuth===authKey&&batch.characters.join(',')===key&&batch.expiresAt>Date.now()?'ready':'loading');
  void (async()=>{try{
   const next=await loadStations(assets,scopeIds,bp,ctrl.signal);
   if(ctrl.signal.aborted)return;
   setBatchAuth(authKey);setBatch({...next,stations:next.stations.map(s=>({...s,...stationNames.current.get(s.id)}))});setObservationAt(Date.now());setClock(Date.now());setStatus('ready');
   timer=setTimeout(()=>refresh(x=>x+1),Math.max(60000,next.expiresAt-Date.now()+1000));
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

  }catch{if(!ctrl.signal.aborted){setBatch(null);setStatus('error');timer=setTimeout(()=>refresh(x=>x+1),60000);}}})();
  return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);};
 },[enabled,selected,key,authKey,accountStatus,bp,version]);
 // Optional reads run independently of inventory and station-name resolution.
 useEffect(()=>{
  if(moduleAuth!==authKey||!selected||!enabled){setSkills({});setBlueprints({});setColonies({});setJobs({});setModuleErrors({});}setModuleAuth(authKey);
  if(!enabled||!selected||accountStatus!=='ready'||!characters.length)return;
  const ctrl=new AbortController(),timers=new Set<ReturnType<typeof setTimeout>>();
  const run=async<T,>(id:string,kind:string,load:()=>Promise<T>,save:(v:T)=>void,expiry:(v:T)=>number)=>{
   if(ctrl.signal.aborted)return;
   let delay=60000;
   try{const value=await load();if(ctrl.signal.aborted)return;save(value);setModuleErrors(old=>({...old,[id+':'+kind]:false}));delay=Math.max(60000,expiry(value)-Date.now()+1000);}
   catch{if(ctrl.signal.aborted)return;if(kind==='skills')setSkills(old=>{const next={...old};delete next[id];return next;});setModuleErrors(old=>({...old,[id+':'+kind]:true}));}
   if(ctrl.signal.aborted)return;
   const timer=setTimeout(()=>{timers.delete(timer);void run(id,kind,load,save,expiry);},delay);timers.add(timer);
  };
  // Start separate lanes, each character staggered to avoid a large simultaneous burst.
  const launch=(index:number,work:()=>void)=>{const timer=setTimeout(()=>{timers.delete(timer);if(!ctrl.signal.aborted)work();},index*150);timers.add(timer);};
  characters.forEach((c,i)=>{
   if(c.scopes.includes(skillScope))launch(i,()=>void run(c.id,'skills',()=>characterData.skills(c.id,ctrl.signal),v=>setSkills(old=>({...old,[c.id]:v})),()=>Date.now()+300000));
   if(c.scopes.includes(blueprintScope))launch(i,()=>void run(c.id,'blueprints',()=>productionAssets.blueprints(c.id,ctrl.signal),v=>setBlueprints(old=>({...old,[c.id]:v})),v=>v.expiresAt));
   if(c.scopes.includes(jobScope))launch(i,()=>void run(c.id,'jobs',()=>productionAssets.jobs(c.id,ctrl.signal),v=>setJobs(old=>({...old,[c.id]:v})),v=>v.expiresAt));
   if(c.scopes.includes(planetScope))launch(i,()=>void run(c.id,'colonies',()=>productionAssets.colonies(c.id,ctrl.signal),v=>setColonies(old=>({...old,[c.id]:v})),v=>v.expiresAt));
  });
  return()=>{ctrl.abort();for(const timer of timers)clearTimeout(timer);};
 },[enabled,selected,authKey,accountStatus,moduleVersion]);
 useEffect(()=>{if(!selected)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[selected]);
 const validBatch=selected&&enabled&&accountStatus==='ready'&&batch&&batchAuth===authKey&&batch.characters.join(',')===key&&batch.expiresAt>clock?batch:null;
 const stationId=selection?.stationId??'';
 const inventory:Inventory=useMemo(()=>validBatch?snapshotFor(validBatch,stationId,bp,Date.now()):{stationId,quantities:{},status:'unknown'},[validBatch,stationId,bp]);
 const login=async(extended=true,overview=false)=>{if(!enabled||loginPending)return;setLoginPending(true);setError(false);try{const destination=await sso.begin(isNext()?callbackURL:location.href,overview?[...scopes,blueprintScope,planetScope,jobScope,...overviewScopes]:extended?[...scopes,blueprintScope,planetScope,jobScope]:scopes,sessionStorage);if(isNext()){sessionStorage.setItem('eim.next.flow.v1',new URL(destination).searchParams.get('state')!);}else sessionStorage.removeItem('eim.next.flow.v1');location.assign(destination);}catch{setError(true);setLoginPending(false);}};
 const reload=async()=>{assets.clearCache();productionAssets.clearCache();characterData.clearCache();stationNames.current.clear();setBatch(null);setSkills({});setBlueprints({});setColonies({});setJobs({});try{setCharacters(await accounts.list());refresh(x=>x+1);}catch{setError(true);setAccountStatus('error');}};
 const remove=async(id:string)=>{try{await accounts.remove(id);await reload();}catch{setError(true);}};
 const modulesValid=selected&&enabled&&accountStatus==='ready'&&moduleAuth===authKey;
 const validBlueprints=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(blueprints).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(blueprintScope))&&r.expiresAt>clock)): {},[modulesValid,blueprints,characters, Object.values(blueprints).map(r=>r.expiresAt>clock).join(',')]);
 const validJobs=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(jobs).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(jobScope))&&r.expiresAt>clock)): {},[modulesValid,jobs,characters,Object.values(jobs).map(r=>r.expiresAt>clock).join(',')]);
 const validColonies=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(colonies).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(planetScope))&&r.expiresAt>clock)): {},[modulesValid,colonies,characters,Object.values(colonies).map(r=>r.expiresAt>clock).join(',')]);
 return {enabled,characters,accountStatus,error,loginPending,login,remove,reload,refresh:()=>{refresh(x=>x+1);refreshModules(x=>x+1);},status,stationNamesLoading,stations:validBatch?.stations??[],inventory,moduleErrors:modulesValid?moduleErrors:{},skills:modulesValid?skills:{},blueprints:validBlueprints,jobs:validJobs,colonies:validColonies,scope:validBatch?'esi:'+key+':'+stationId:null,observedAt:validBatch?observationAt:null};
}
