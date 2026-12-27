import {useEffect,useMemo,useRef,useState} from 'react';
import type {ColonyObservation} from '../colony-monitor.ts';
import type {PIRecipe} from '../acquisition-data.ts';
import type {PIProfile} from '../pi.ts';
import {assignPilots} from '../pi-optimizer.ts';
import type {DemoSettings} from './workspace.ts';
import {characterData,cacheContext,readDisplaySnapshot,writeDisplaySnapshot,retainedCharacterMs} from './useEsi.ts';
import type {useEsi} from './useEsi.ts';
import type {PlanetaryProjection} from './usePlanetaryProjection.ts';
import {AcquisitionSettings} from './AcquisitionSettings.tsx';
import type {PlannedPlanet} from './PlanetCapacity.tsx';
import {PIMonitor} from './PIMonitor.tsx';
type T=(es:string,en:string)=>string;
export type PlanetAlertSnapshot={fingerprint:string;entries:{key:string;label:string;expiresAt:number;programEnd:number}[]};
export function PlanetaryPage({settings,profiles,esi,save,t,names,recipes,volumes,capacities,copy,plan,planName,resetPlan,onPlanetAlerts}:{settings:DemoSettings;profiles:readonly PIProfile[];esi:ReturnType<typeof useEsi>;save:(s:Partial<DemoSettings>)=>void;t:T;names:ReadonlyMap<number,string>;recipes?:ReadonlyMap<number,PIRecipe>;volumes?:ReadonlyMap<number,number>;capacities?:ReadonlyMap<number,number>;copy:(s:string)=>void;plan?:PlanetaryProjection['selected'];planName?:string;resetPlan:()=>void;onPlanetAlerts:(s:PlanetAlertSnapshot)=>void}){
 const [tab,setTab]=useState<'capacity'|'monitor'>('capacity'),[selected,setSelected]=useState<string|null>(null),[results,setResults]=useState<Record<string,ColonyObservation|null>>({}),[now,setNow]=useState(Date.now()),[refreshing,setRefreshing]=useState(false);
 const snapshots=useRef(new Map<string,ColonyObservation|null>()),returnKey=useRef<string|null>(null),returnScroll=useRef(0),previousRefresh=useRef(esi.manualRefreshVersion);
 const fingerprint=esi.characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 const entries=esi.characters.flatMap(c=>(esi.colonies[c.id]?.data??[]).map(p=>({c,p,key:c.id+':'+p.planetId})));
 const entryKey=entries.map(e=>e.key+':'+e.c.scopes.join(',')).sort().join('|');
 useEffect(()=>{snapshots.current.clear();setResults({});setSelected(null);},[fingerprint]);
 useEffect(()=>{const ctrl=new AbortController(),explicit=previousRefresh.current!==esi.manualRefreshVersion;previousRefresh.current=esi.manualRefreshVersion;setRefreshing(entries.length>0);
 const load=async()=>{const epoch=await cacheContext(fingerprint);if(ctrl.signal.aborted)return;
  const retained=await Promise.all(entries.map(async e=>[e.key,await readDisplaySnapshot<ColonyObservation>(epoch,'colony:'+e.key)] as const));
  if(ctrl.signal.aborted)return;
  for(const [key,r] of retained){const existing=snapshots.current.get(key);if(r&&r.value.observedAt===r.observedAt&&(!existing||existing.observedAt<r.observedAt))snapshots.current.set(key,r.value);}
  const publish=()=>{if(!ctrl.signal.aborted){setResults(Object.fromEntries(snapshots.current));setNow(Date.now());}};
  publish();const needed=entries.filter(e=>{const r=snapshots.current.get(e.key);return !r||Date.now()-r.observedAt>=retainedCharacterMs||(explicit&&r.expiresAt<=Date.now());});let cursor=0,timer:ReturnType<typeof setTimeout>|undefined;
  const worker=async()=>{while(!ctrl.signal.aborted&&cursor<needed.length){const e=needed[cursor++];let result=snapshots.current.get(e.key);try{result=await characterData.colony(e.c.id,e.p.planetId,ctrl.signal,e.p.systemId);}catch{result=result??null;}if(ctrl.signal.aborted)return;snapshots.current.set(e.key,result??null);if(timer===undefined)timer=setTimeout(()=>{timer=undefined;publish();},120);if(result)await writeDisplaySnapshot(epoch,'colony:'+e.key,result,result.observedAt);}};
  await Promise.all(Array.from({length:Math.min(3,needed.length)},worker));if(timer!==undefined)clearTimeout(timer);if(ctrl.signal.aborted)return;publish();setRefreshing(false);if(!entries.length&&esi.characters.length)return;
  const alerts=entries.flatMap(e=>{const r=snapshots.current.get(e.key);if(!r)return [];const ends=r.pins.flatMap(p=>p.extractor&&p.expiry!==null?[p.expiry]:[]);return ends.length?[{key:e.key,label:e.c.name+' · '+(r.name??e.p.type),expiresAt:r.expiresAt,programEnd:Math.min(...ends)}]:[];});onPlanetAlerts({fingerprint,entries:alerts});
 };void load();return()=>ctrl.abort();},[fingerprint,entryKey,esi.manualRefreshVersion]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[]);
 const open=(key:string)=>{returnKey.current=key;returnScroll.current=window.scrollY;setSelected(key);window.scrollTo(0,0);};
 useEffect(()=>{if(!selected&&returnKey.current){const key=returnKey.current;returnKey.current=null;document.querySelector<HTMLElement>('[data-planet-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});window.scrollTo(0,returnScroll.current);}},[selected]);
 const planSlots=useMemo(()=>{if(!plan||!recipes)return undefined;const slots=new Map<string,PlannedPlanet[]>(),distributed=new Map<number,number>();for(const allocation of assignPilots(profiles,plan.jobs,recipes)){const j=plan.jobs.find(x=>x.id===allocation.id),r=recipes.get(allocation.id);if(!j||!r)continue;const prior=distributed.get(j.id)??0,items=slots.get(allocation.pilot)??[];for(let i=0;i<allocation.planets;i++){const cycles=Math.floor(j.cycles/j.planets)+(prior+i<j.cycles%j.planets?1:0);items.push({id:j.id,tier:r.tier,output:cycles*r.output.quantity,hours:plan.windows.get(j.id)??j.hours});}distributed.set(j.id,prior+allocation.planets);slots.set(allocation.pilot,items);}return slots;},[plan,profiles,recipes]);
 const changeTab=(value:'capacity'|'monitor')=>{returnKey.current=null;setSelected(null);setTab(value);};
 return <><nav className="planetary-nav" aria-label={t('Secciones Planetary','Planetary sections')}><button type="button" aria-pressed={tab==='capacity'&&!selected} onClick={()=>changeTab('capacity')}>{t('Capacidad Planetaria','Planetary Capacity')}</button><button type="button" data-planet-key="matrix" aria-pressed={tab==='monitor'||!!selected} onClick={()=>changeTab('monitor')}>{t('Monitor Planetario','Planetary Monitor')}</button></nav>{(selected||tab==='monitor')&&<PIMonitor key={selected??'matrix'} esi={esi} names={names} recipes={recipes} volumes={volumes} capacities={capacities} copy={copy} t={t} observations={results} now={now} refreshing={refreshing} refreshObservations={esi.refresh} initialPlanet={selected??undefined} back={()=>setSelected(null)}/>}<div hidden={!!selected||tab!=='capacity'}><AcquisitionSettings settings={settings} profiles={profiles} esi={esi} save={save} t={t} openPlanet={open} observations={results} now={now} names={names} recipes={recipes} planSlots={planSlots} resetPlan={resetPlan} planName={planName}/></div></>;
}
