import {useEffect,useMemo,useRef,useState} from 'react';
import {SsoClient} from '../sso.ts';
import type {CharacterClaims} from '../sso.ts';
import {Accounts,assetScope,scopes,browserLock} from '../accounts.ts';
import {ProductionAssets,blueprintScope,planetScope,jobScope} from '../esi-production-assets.ts';
import type {Revision,BlueprintRecord,Colony,IndustryJob} from '../esi-production-assets.ts';
import {EncryptedVault} from '../session-vault.ts';
import {EsiAssets,EsiFailure} from '../esi-transport.ts';
import {loadStations,snapshotFor,retainedStationSnapshot,discoverStations,stationExtraAssets,collectStationObservations,mergeStations} from '../esi-stations.ts';
import type {StationBatch,StationCandidate} from '../esi-stations.ts';
import {CharacterData,StationNameError,skillScope,structureScope,overviewScopes,searchScope} from '../esi-character.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {Inventory} from '../engine.ts';
import {mapConcurrent} from '../concurrent.ts';
export const callbackURL='https://evi-industrial.github.io/';
const publicClient='8ff2506aaea3482e98728345619f56d2';
export const sso=new SsoClient(publicClient,callbackURL);
const vault=new EncryptedVault();
const accounts=new Accounts(vault,s=>sso.renew(s));
const authorizationKey=(list:readonly {id:string;scopes:readonly string[]}[])=>list.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
export async function cacheContext(expected:string){try{return await browserLock(async()=>{const current=await vault.read();return current.length&&authorizationKey(current)===expected?await vault.cacheEpoch():null;});}catch{return null;}}
// Display-only snapshots use the existing authorization-bound encrypted vault.
export const retainedCharacterMs=60*60*1000;
export async function readDisplaySnapshot<T>(epoch:string|null,id:string){return epoch?await vault.readCache<T>(epoch,'display-v2:'+id):null;}
export async function writeDisplaySnapshot<T>(epoch:string|null,id:string,value:T,observedAt:number,serverExpiresAt=0){
 if(epoch)await vault.writeCache(epoch,'display-v2:'+id,{value,observedAt,expiresAt:Math.max(observedAt+retainedCharacterMs,Number.isFinite(serverExpiresAt)?serverExpiresAt:0)});
}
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
 const [stationNamesLoading,setStationNamesLoading]=useState(false),[stationNameFailures,setStationNameFailures]=useState<Record<string,'permission'|'retry'>>({});
 const [batchAuth,setBatchAuth]=useState('');
 const [directory,setDirectory]=useState<{auth:string;key:string;stations:StationCandidate[]}>({auth:'',key:'',stations:[]});
 const individualBatches=useRef(new Map<string,{batch:StationBatch;observedAt:number}>());
 const [inventoryFailure,setInventoryFailure]=useState<{kind:EsiFailure['kind'];httpStatus?:number;retryAt?:number}|null>(null);
 const [moduleAuth,setModuleAuth]=useState('');
 const [moduleErrors,setModuleErrors]=useState<Record<string,boolean>>({});
 const stationNames=useRef(new Map<string,{name:string;systemId:number;typeId?:number}>()),stationNameAuth=useRef(''),scopeBatches=useRef(new Map<string,{batch:StationBatch;observedAt:number}>());
 const [observationAt,setObservationAt]=useState<number|null>(null),[inventoryClock,setInventoryClock]=useState(Date.now());const previousInventoryRefresh=useRef(0);const [industryVersion,refreshIndustryModules]=useState(0),[colonyListVersion,refreshColonyList]=useState(0),[manualRefreshVersion,refreshManual]=useState(0),[characterRefreshVersion,refreshCharacterVersion]=useState(0),[planetaryRefreshVersion,refreshPlanetaryVersion]=useState(0);
 const emptySkills=useMemo(()=>({} as Record<string,SkillSummary>),[]),emptyErrors=useMemo(()=>({} as Record<string,boolean>),[]),emptyStations=useMemo(()=>[] as StationCandidate[],[]);
 const bp=useMemo(()=>new Set([...catalog.recipes.values()].map(r=>r.blueprintId)),[catalog]);
 const enabled=canConnect();
 useEffect(()=>{let alive=true;if(!enabled){setAccountStatus('ready');return;}
  void (async()=>{try{if(callback){try{await accounts.add(await sso.finish(callback,sessionStorage));}catch{if(alive)setError(true);}}const list=await accounts.list();if(alive){setCharacters(list);setAccountStatus('ready');}}catch{if(alive)setAccountStatus('error');}})();
  return()=>{alive=false;};
 },[enabled,callback]);
 const ids=selection?(selection.characterIds??characters.filter(c=>c.scopes.includes(assetScope)).map(c=>c.id)):[],key=[...new Set(ids)].sort().join(',');
 const authKey=authorizationKey(characters);
 const selected=selection!==undefined;
 const inventoryTarget=JSON.stringify([selection?.characterIds===null?'all':selection?.characterIds?[...selection.characterIds].sort():null,selection?.stationId??null]);
 const previousInventoryTarget=useRef(inventoryTarget);
 useEffect(()=>{
  setStationNamesLoading(false);setStationNameFailures({});setInventoryFailure(null);
  if(stationNameAuth.current!==authKey){stationNameAuth.current=authKey;stationNames.current.clear();scopeBatches.current.clear();individualBatches.current.clear();}
  const explicit=version!==previousInventoryRefresh.current||inventoryTarget!==previousInventoryTarget.current;previousInventoryRefresh.current=version;previousInventoryTarget.current=inventoryTarget;
  if(!enabled||!selected||!key||accountStatus!=='ready'){setStatus('idle');return;}
  const scopeIds=key.split(',');
  if(scopeIds.some(id=>!characters.some(c=>c.id===id&&c.scopes.includes(assetScope)))){setInventoryFailure({kind:'auth'});setStatus('error');return;}
  const ctrl=new AbortController();const existing=batch&&batchAuth===authKey&&batch.characters.join(',')===key&&observationAt!==null?{batch,observedAt:observationAt}:scopeBatches.current.get(key)??null;
  setStatus(existing&&!explicit?'ready':'loading');
  void (async()=>{try{
   const epoch=await cacheContext(authKey),cacheId='station-batch-v2:'+catalog.release+':'+key,legacyId='station-batch:'+catalog.release+':'+key;
   if(ctrl.signal.aborted)return;
   let next=existing?.batch,observedAt=existing?.observedAt??Date.now();
   if(epoch&&!next){const cached=await vault.readCache<StationBatch>(epoch,cacheId)??await vault.readCache<StationBatch>(epoch,legacyId);if(cached){try{
    const validated=discoverStations(scopeIds,cached.value.responses,bp,cached.observedAt);if(validated.expiresAt!==cached.value.expiresAt)throw Error('Cache revision mismatch');
    next=validated;observedAt=cached.observedAt;
    for(const s of cached.value.stations)if(next.stations.some(n=>n.id===s.id&&n.kind===s.kind)&&typeof s.name==='string'&&s.name&&Number.isSafeInteger(s.systemId)&&s.systemId!>0)stationNames.current.set(s.id,{name:s.name,systemId:s.systemId!,typeId:s.typeId});
   }catch{next=undefined;}}}
   if(ctrl.signal.aborted)return;
   const named=(s:StationCandidate)=>({...s,...stationNames.current.get(s.id)});
   const directoryStations=()=>mergeStations(next?.stations??[],...scopeIds.map(id=>individualBatches.current.get(id)?.batch.stations??[]));
   const publishDirectory=()=>{if(!ctrl.signal.aborted)setDirectory({auth:authKey,key,stations:directoryStations().map(named)});};
   const namedBatch=()=>({...next!,stations:next!.stations.map(named)});
   const publish=()=>{const current=namedBatch();scopeBatches.current.set(key,{batch:current,observedAt});setBatchAuth(authKey);setBatch(current);setObservationAt(observedAt);setInventoryClock(Date.now());};
   if(next)publish();publishDirectory();
   // Reuse complete observations on ordinary reload; manual refresh never bypasses CCP freshness.
   // A retained but server-expired snapshot remains display-only until a verified replacement arrives.
   if(!next||(next.expiresAt<=Date.now()&&(explicit||Date.now()-observedAt>=retainedCharacterMs))){
    setStatus('loading');
    const result=await collectStationObservations(scopeIds,bp,async id=>{
     const individualId='station-character-v1:'+catalog.release+':'+id;
     let own=individualBatches.current.get(id);
     if(!own&&epoch){const cached=await vault.readCache<StationBatch>(epoch,individualId);if(cached){try{const validated=discoverStations([id],cached.value.responses,bp,cached.observedAt);if(validated.expiresAt===cached.value.expiresAt)own={batch:validated,observedAt:cached.observedAt};}catch{}}}
     if(ctrl.signal.aborted)throw Error('Cancelled station discovery');
     if(own){individualBatches.current.set(id,own);publishDirectory();if(own.batch.expiresAt>Date.now())return own.batch;}
     const loaded=await loadStations(assets,[id],bp,ctrl.signal);if(ctrl.signal.aborted)throw Error('Cancelled station discovery');
     const at=Date.now();individualBatches.current.set(id,{batch:loaded,observedAt:at});if(epoch&&at<loaded.expiresAt)void vault.writeCache(epoch,individualId,{value:loaded,observedAt:at,expiresAt:Math.max(loaded.expiresAt,at+retainedCharacterMs)});return loaded;
    },()=>publishDirectory(),ctrl.signal);
    if(ctrl.signal.aborted)return;
    if(result.batch){next=result.batch;observedAt=Date.now();publish();setStatus('ready');}
    else{const error=result.error;setInventoryFailure(error instanceof EsiFailure?{kind:error.kind,httpStatus:error.httpStatus,retryAt:error.retryAt}:{kind:'revision'});setStatus('error');}
   }else setStatus('ready');
   publishDirectory();
   const persist=()=>{if(epoch&&next&&observedAt<next.expiresAt)void vault.writeCache(epoch,cacheId,{value:namedBatch(),observedAt,expiresAt:Math.max(next.expiresAt,observedAt+retainedCharacterMs)});};
   persist();
   const stations=directoryStations().filter(s=>!stationNames.current.has(s.id)).sort((a,b)=>Number(b.id===selection?.stationId)-Number(a.id===selection?.stationId));
   if(!stations.length)return;
   setStationNamesLoading(true);
   const resolveName=async (station:StationCandidate)=>{
    if(ctrl.signal.aborted)return;
    const permitted=station.characterIds.filter(id=>characters.some(c=>c.id===id&&c.scopes.includes(structureScope)));
    const authIds=[...new Set([...permitted,...characters.filter(c=>c.scopes.includes(structureScope)).map(c=>c.id)])];
    if(station.kind==='structure'&&!authIds.length){setStationNameFailures(old=>({...old,[station.id]:'permission'}));return;}
    try{const resolved=await characterData.station({...station,characterIds:station.kind==='structure'?authIds:station.characterIds},ctrl.signal);if(!ctrl.signal.aborted&&resolved.name&&resolved.systemId){stationNames.current.set(resolved.id,{name:resolved.name,systemId:resolved.systemId,typeId:resolved.typeId});if(next)publish();publishDirectory();}}catch(e){if(!ctrl.signal.aborted)setStationNameFailures(old=>({...old,[station.id]:e instanceof StationNameError?e.reason:'retry'}));}
   };
   // Publish the selected location before the slower tail. No new endpoint or polling.
   const priority=stations[0]?.id===selection?.stationId?stations.shift():undefined;
   if(priority){await resolveName(priority);if(ctrl.signal.aborted)return;if(next)publish();publishDirectory();persist();}
   await mapConcurrent(stations,2,resolveName);
   if(!ctrl.signal.aborted){if(next)publish();publishDirectory();setStationNamesLoading(false);persist();}
  }catch(error){if(!ctrl.signal.aborted){setInventoryFailure(error instanceof EsiFailure?{kind:error.kind,httpStatus:error.httpStatus,retryAt:error.retryAt}:{kind:'revision'});setStatus('error');setStationNamesLoading(false);}}})();
  return()=>ctrl.abort();
 },[enabled,selected,key,authKey,accountStatus,bp,version,catalog.release,inventoryTarget]);
 // Clear only when authorization changes, not when a section requests its own revision.
 useEffect(()=>{if(moduleAuth!==authKey||!selected||!enabled){setSkills({});setBlueprints({});setColonies({});setJobs({});setModuleErrors({});}setModuleAuth(authKey);},[authKey,selected,enabled]);
 const syncModules=(group:'industry'|'planetary')=>{
  if(!enabled||!selected||accountStatus!=='ready'||!characters.length)return;
  const ctrl=new AbortController();const work:Array<(epoch:string|null)=>Promise<(()=>Promise<void>)|null>>=[],pending:Array<()=>void>=[];let timer:ReturnType<typeof setTimeout>|undefined;
  const flush=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;if(ctrl.signal.aborted)return;for(const publish of pending.splice(0))publish();};
  const stage=(publish:()=>void)=>{if(ctrl.signal.aborted)return;pending.push(publish);if(timer===undefined)timer=setTimeout(flush,120);};
  const add=<T,>(id:string,kind:string,load:()=>Promise<Revision<T>>,save:(v:Revision<T>)=>void)=>{
   const key=id+':'+kind,cacheId='module:'+key;
   const success=(v:Revision<T>)=>{save(v);setModuleErrors(old=>{if(!(key in old))return old;const next={...old};delete next[key];return next;});};
   work.push(async epoch=>{
    const cached=epoch?await vault.readCache<T>(epoch,cacheId):null;if(ctrl.signal.aborted)return null;
    if(cached&&cached.expiresAt>Date.now()){pending.push(()=>success({data:cached.value,expiresAt:cached.expiresAt}));return null;}
    return async()=>{if(ctrl.signal.aborted)return;try{
     const value=await load();if(ctrl.signal.aborted)return;stage(()=>success(value));
     if(epoch)void vault.writeCache(epoch,cacheId,{value:value.data,expiresAt:value.expiresAt,observedAt:Date.now()});
    }catch{if(!ctrl.signal.aborted)stage(()=>setModuleErrors(old=>old[key]?old:{...old,[key]:true}));}};
   });
  };
  // Economic dependencies are enqueued before colony details and cosmetic metadata.
  if(group==='industry')for(const c of characters)if(c.scopes.includes(skillScope))add(c.id,'skills',()=>characterData.skillsRevision(c.id,ctrl.signal),v=>setSkills(old=>({...old,[c.id]:{...v.data,skillExpiresAt:v.expiresAt}})));
  if(group==='industry')for(const c of characters)if(c.scopes.includes(blueprintScope))add(c.id,'blueprints',()=>productionAssets.blueprints(c.id,ctrl.signal),v=>setBlueprints(old=>({...old,[c.id]:v})));
  if(group==='industry')for(const c of characters)if(c.scopes.includes(jobScope))add(c.id,'jobs',()=>productionAssets.jobs(c.id,ctrl.signal),v=>setJobs(old=>({...old,[c.id]:v})));
  if(group==='planetary')for(const c of characters)if(c.scopes.includes(planetScope))add(c.id,'colonies',()=>productionAssets.colonies(c.id,ctrl.signal),v=>setColonies(old=>({...old,[c.id]:v})));
  void (async()=>{const epoch=await cacheContext(authKey);if(ctrl.signal.aborted)return;const loads=await Promise.all(work.map(w=>w(epoch)));if(ctrl.signal.aborted)return;flush();await mapConcurrent(loads.filter((w):w is ()=>Promise<void>=>w!==null),4,w=>w());flush();})();
  return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);pending.length=0;};
 };
 useEffect(()=>syncModules('industry'),[enabled,selected,authKey,accountStatus,industryVersion]);
 useEffect(()=>syncModules('planetary'),[enabled,selected,authKey,accountStatus,colonyListVersion]);
 const validBatch=selected&&enabled&&accountStatus==='ready'&&batch&&batchAuth===authKey&&batch.characters.join(',')===key?batch:null;
 const availableStations=useMemo(()=>selected&&enabled&&accountStatus==='ready'&&directory.auth===authKey&&directory.key===key?mergeStations(validBatch?.stations??[],directory.stations):validBatch?.stations??emptyStations,[selected,enabled,accountStatus,directory,authKey,key,validBatch?.stations,emptyStations]);
 const stationId=selection?.stationId??'';
 // Expiry invalidates verified stock locally, without scheduling another download.
 useEffect(()=>{if(!validBatch||validBatch.expiresAt<=Date.now())return;const timer=setTimeout(()=>setInventoryClock(Date.now()),Math.min(2147483647,Math.max(50,validBatch.expiresAt-Date.now()+50)));return()=>clearTimeout(timer);},[validBatch?.expiresAt,inventoryClock]);
 const inventory:Inventory=useMemo(()=>validBatch?snapshotFor(validBatch,stationId,bp,Date.now()):{stationId,quantities:{},status:'unknown'},[validBatch?.responses,validBatch?.expiresAt,stationId,bp,observationAt,inventoryClock]);
 const retainedInventory:Inventory=useMemo(()=>validBatch&&observationAt!==null?retainedStationSnapshot(validBatch,stationId,bp,observationAt,Date.now()):inventory,[validBatch?.responses,validBatch?.expiresAt,stationId,bp,observationAt,inventoryClock,inventory]);
 const stationAssets=useMemo(()=>validBatch&&retainedInventory.status!=='unknown'?stationExtraAssets(validBatch,stationId,bp):[],[validBatch?.responses,stationId,bp,retainedInventory.status]);
 const login=async(extraScopes:readonly string[]=[])=>{if(!enabled||loginPending)return;setLoginPending(true);setError(false);try{const destination=await sso.begin(isNext()?callbackURL:location.href,[...new Set([...scopes,blueprintScope,planetScope,jobScope,...overviewScopes,...(characters.some(c=>c.scopes.includes(searchScope))?[searchScope]:[]),...extraScopes])],sessionStorage);if(isNext()){sessionStorage.setItem('eim.next.flow.v1',new URL(destination).searchParams.get('state')!);}else sessionStorage.removeItem('eim.next.flow.v1');location.assign(destination);}catch{setError(true);setLoginPending(false);}};
 const reload=async()=>{assets.clearCache();productionAssets.clearCache();characterData.clearCache();stationNames.current.clear();scopeBatches.current.clear();individualBatches.current.clear();setDirectory({auth:'',key:'',stations:[]});setBatch(null);setSkills({});setBlueprints({});setColonies({});setJobs({});try{setCharacters(await accounts.list());refresh(x=>x+1);}catch{setError(true);setAccountStatus('error');}};
 const remove=async(id:string)=>{try{await accounts.remove(id);await reload();}catch{setError(true);}};
 const modulesValid=selected&&enabled&&accountStatus==='ready'&&moduleAuth===authKey;
 const validBlueprints=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(blueprints).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(blueprintScope)))): {},[modulesValid,blueprints,characters]);
 const validJobs=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(jobs).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(jobScope)))): {},[modulesValid,jobs,characters]);
 const validColonies=useMemo(()=>modulesValid?Object.fromEntries(Object.entries(colonies).filter(([id,r])=>characters.some(c=>c.id===id&&c.scopes.includes(planetScope)))): {},[modulesValid,colonies,characters]);
 return {enabled,characters,accountStatus,error,loginPending,login,remove,reload,refreshVersion:version,manualRefreshVersion,characterRefreshVersion,planetaryRefreshVersion,refresh:()=>{refreshManual(x=>x+1);refresh(x=>x+1);refreshIndustryModules(x=>x+1);refreshColonyList(x=>x+1);refreshCharacterVersion(x=>x+1);refreshPlanetaryVersion(x=>x+1);},refreshCharacters:()=>{refreshCharacterVersion(x=>x+1);refreshIndustryModules(x=>x+1);refreshColonyList(x=>x+1);},refreshIndustry:()=>refreshIndustryModules(x=>x+1),refreshPlanetary:()=>{refreshColonyList(x=>x+1);refreshPlanetaryVersion(x=>x+1);},status,inventoryFailure,refreshInventory:()=>refresh(x=>x+1),stationNamesLoading,stationNameFailures,stationAssets,stations:validBatch?.stations??emptyStations,availableStations,inventory,retainedInventory,moduleErrors:modulesValid?moduleErrors:emptyErrors,skills:modulesValid?skills:emptySkills,blueprints:validBlueprints,jobs:validJobs,colonies:validColonies,scope:validBatch?'esi:'+key+':'+stationId:null,observedAt:validBatch?observationAt:null,inventoryExpiresAt:validBatch?.expiresAt??null};
}
