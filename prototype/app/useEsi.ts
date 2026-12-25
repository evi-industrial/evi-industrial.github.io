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
import {CharacterData,skillScope,structureScope} from '../esi-character.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {Inventory} from '../engine.ts';
export const callbackURL='https://evi-industrial.github.io/';
const publicClient='8ff2506aaea3482e98728345619f56d2';
export const sso=new SsoClient(publicClient,callbackURL);
const accounts=new Accounts(new EncryptedVault(),s=>sso.renew(s));
const assets=new EsiAssets((id,force)=>accounts.access(id,force));
const productionAssets=new ProductionAssets((id,force,scope)=>accounts.access(id,force,scope));
const characterData=new CharacterData((id,force,scope)=>accounts.access(id,force,scope));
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
 const stationNames=useRef(new Map<string,{name:string;systemId:number}>());
 const [clock,setClock]=useState(Date.now()),[observationAt,setObservationAt]=useState<number|null>(null);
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
  setBatch(null);setSkills({});setBlueprints({});setColonies({});setJobs({});setObservationAt(null);setStatus('idle');setStationNamesLoading(false);
  if(!enabled||!selected||!key||accountStatus!=='ready')return;
  const scopeIds=key.split(',');
  if(scopeIds.some(id=>!characters.some(c=>c.id===id&&c.scopes.includes(assetScope)))){setStatus('error');return;}
  const ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;setStatus('loading');
  void (async()=>{try{
   const next=await loadStations(assets,scopeIds,bp,ctrl.signal);
   if(ctrl.signal.aborted)return;
   setBatchAuth(authKey);setBatch({...next,stations:next.stations.map(s=>({...s,...stationNames.current.get(s.id)}))});setObservationAt(Date.now());setClock(Date.now());setStatus('ready');
   timer=setTimeout(()=>refresh(x=>x+1),Math.max(1000,next.expiresAt-Date.now()+1000));
   // Metadata and skills are optional; failure must not turn into zero skills or zero inventory.
   setStationNamesLoading(true);
   const stations=next.stations;
   let cursor=0;
   const resolveNames=async()=>{while(!ctrl.signal.aborted&&cursor<stations.length){const station=stations[cursor++];
     const permitted=station.characterIds.filter(id=>characters.some(c=>c.id===id&&c.scopes.includes(structureScope)));
     const authIds=[...new Set([...permitted,...characters.filter(c=>c.scopes.includes(structureScope)).map(c=>c.id)])];
     if(station.kind==='structure'&&!authIds.length)continue;
     try{const resolved=await characterData.station({...station,characterIds:station.kind==='structure'?authIds:station.characterIds},ctrl.signal);if(ctrl.signal.aborted)continue;if(resolved.name&&resolved.systemId){stationNames.current.set(resolved.id,{name:resolved.name,systemId:resolved.systemId});setBatch(b=>b?{...b,stations:b.stations.map(s=>s.id===resolved.id?{...s,name:resolved.name,systemId:resolved.systemId}:s)}:b);}}catch{}
   }};
   await Promise.all(Array.from({length:Math.min(4,stations.length)},resolveNames));
   if(!ctrl.signal.aborted)setStationNamesLoading(false);
   for(const id of scopeIds){if(ctrl.signal.aborted)return;if(!characters.some(c=>c.id===id&&c.scopes.includes(skillScope)))continue;try{const s=await characterData.skills(id,ctrl.signal);if(!ctrl.signal.aborted)setSkills(old=>({...old,[id]:s}));}catch{}}
     for(const id of scopeIds){if(ctrl.signal.aborted)return;const c=characters.find(c=>c.id===id);
    if(c?.scopes.includes(blueprintScope))try{const b=await productionAssets.blueprints(id,ctrl.signal);if(!ctrl.signal.aborted)setBlueprints(old=>({...old,[id]:b}));}catch{}
    if(c?.scopes.includes(jobScope))try{const j=await productionAssets.jobs(id,ctrl.signal);if(!ctrl.signal.aborted)setJobs(old=>({...old,[id]:j}));}catch{}
    if(c?.scopes.includes(planetScope))try{const p=await productionAssets.colonies(id,ctrl.signal);if(!ctrl.signal.aborted)setColonies(old=>({...old,[id]:p}));}catch{}
   }
  }catch{if(!ctrl.signal.aborted){setBatch(null);setStatus('error');timer=setTimeout(()=>refresh(x=>x+1),60000);}}})();
  return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);};
 },[enabled,selected,key,authKey,accountStatus,bp,version]);
 useEffect(()=>{if(!selected)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[selected]);
 const validBatch=selected&&enabled&&accountStatus==='ready'&&batch&&batchAuth===authKey&&batch.characters.join(',')===key&&batch.expiresAt>clock?batch:null;
 const stationId=selection?.stationId??'';
 const inventory:Inventory=useMemo(()=>validBatch?snapshotFor(validBatch,stationId,bp,Date.now()):{stationId,quantities:{},status:'unknown'},[validBatch,stationId,bp]);
 const login=async(extended=false)=>{if(!enabled||loginPending)return;setLoginPending(true);setError(false);try{const destination=await sso.begin(isNext()?callbackURL:location.href,extended?[...scopes,blueprintScope,planetScope,jobScope]:scopes,sessionStorage);if(isNext()){sessionStorage.setItem('eim.next.flow.v1',new URL(destination).searchParams.get('state')!);}else sessionStorage.removeItem('eim.next.flow.v1');location.assign(destination);}catch{setError(true);setLoginPending(false);}};
 const reload=async()=>{stationNames.current.clear();setBatch(null);setSkills({});setBlueprints({});setColonies({});setJobs({});try{setCharacters(await accounts.list());refresh(x=>x+1);}catch{setError(true);setAccountStatus('error');}};
 const remove=async(id:string)=>{try{await accounts.remove(id);await reload();}catch{setError(true);}};
 return {enabled,characters,accountStatus,error,loginPending,login,remove,reload,refresh:()=>refresh(x=>x+1),status,stationNamesLoading,stations:validBatch?.stations??[],inventory,skills:validBatch?skills:{},blueprints:validBatch?Object.fromEntries(Object.entries(blueprints).filter(([id,r])=>validBatch.characters.includes(id)&&r.expiresAt>clock)): {},jobs:validBatch?Object.fromEntries(Object.entries(jobs).filter(([id,r])=>validBatch.characters.includes(id)&&r.expiresAt>clock)): {},colonies:validBatch?Object.fromEntries(Object.entries(colonies).filter(([id,r])=>validBatch.characters.includes(id)&&r.expiresAt>clock)): {},scope:validBatch?'esi:'+key+':'+stationId:null,observedAt:validBatch?observationAt:null};
}
