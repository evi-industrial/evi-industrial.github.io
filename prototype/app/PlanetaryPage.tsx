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
export function PlanetaryPage({visible,settings,profiles,esi,save,t,names,recipes,volumes,capacities,copy,plan,planName,resetPlan,onPlanetAlerts}:{visible:boolean;settings:DemoSettings;profiles:readonly PIProfile[];esi:ReturnType<typeof useEsi>;save:(s:Partial<DemoSettings>)=>void;t:T;names:ReadonlyMap<number,string>;recipes?:ReadonlyMap<number,PIRecipe>;volumes?:ReadonlyMap<number,number>;capacities?:ReadonlyMap<number,number>;copy:(s:string)=>void;plan?:PlanetaryProjection['selected'];planName?:string;resetPlan:()=>void;onPlanetAlerts:(s:PlanetAlertSnapshot)=>void}){
 const [tab,setTab]=useState<'capacity'|'monitor'>('capacity'),[selected,setSelected]=useState<string|null>(null),[results,setResults]=useState<Record<string,ColonyObservation|null>>({}),[now,setNow]=useState(Date.now()),[refreshing,setRefreshing]=useState(false);
 const snapshots=useRef(new Map<string,ColonyObservation|null>()),returnKey=useRef<string|null>(null),returnScroll=useRef(0),previousRefresh=useRef(esi.planetaryRefreshVersion),inspectRef=useRef<(key:string)=>void>(()=>{});
 const [failures,setFailures]=useState<Record<string,string>>({}),[pending,setPending]=useState<Record<string,boolean>>({});
 const fingerprint=esi.characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 const entries=esi.characters.flatMap(c=>(esi.colonies[c.id]?.data??[]).map(p=>({c,p,key:c.id+':'+p.planetId})));
 const entryKey=entries.map(e=>e.key+':'+e.c.scopes.join(',')).sort().join('|');
 useEffect(()=>{snapshots.current.clear();setResults({});setFailures({});setPending({});setSelected(null);},[fingerprint]);
 useEffect(()=>{
 const ctrl=new AbortController(),explicit=previousRefresh.current!==esi.planetaryRefreshVersion;previousRefresh.current=esi.planetaryRefreshVersion;
 const active=new Map<string,Promise<void>>();let epoch:string|null=null,ready=false,timer:ReturnType<typeof setTimeout>|undefined;const requested=new Set<string>();
 const publish=()=>{if(!ctrl.signal.aborted){setResults(Object.fromEntries(snapshots.current));setNow(Date.now());}};
 const schedule=()=>{if(timer===undefined)timer=setTimeout(()=>{timer=undefined;publish();},100);};
 const reason=(error:unknown)=>{const msg=error instanceof Error?error.message:'';const http=msg.match(/^Character data HTTP (\d{3})$/);return http?'HTTP '+http[1]:/limit|paused/i.test(msg)?'rate-limit':/Invalid colony layout|Invalid pin/i.test(msg)?'layout':/timeout|timed out/i.test(msg)?'timeout':/authorization|scope/i.test(msg)?'authorization':'network';};
 const loadOne=(e:typeof entries[number])=>{
  const existing=active.get(e.key);if(existing)return existing;
  setPending(old=>({...old,[e.key]:true}));const task=(async()=>{try{const previous=snapshots.current.get(e.key);const result=await characterData.colony(e.c.id,e.p.planetId,ctrl.signal,e.p.systemId,previous??undefined,core=>{if(!ctrl.signal.aborted){snapshots.current.set(e.key,core);schedule();}});if(ctrl.signal.aborted)return;snapshots.current.set(e.key,result);setFailures(old=>{if(!(e.key in old))return old;const next={...old};delete next[e.key];return next;});schedule();await writeDisplaySnapshot(epoch,'colony:'+e.key,result,result.observedAt,result.expiresAt);}catch(error){if(ctrl.signal.aborted)return;if(!snapshots.current.get(e.key))snapshots.current.set(e.key,null);setFailures(old=>({...old,[e.key]:reason(error)}));schedule();}})();
  active.set(e.key,task);void task.finally(()=>{active.delete(e.key);if(!ctrl.signal.aborted)setPending(old=>({...old,[e.key]:false}));});return task;
 };
 const inspect=(key:string)=>{requested.add(key);if(!ready||ctrl.signal.aborted)return;const e=entries.find(x=>x.key===key),r=snapshots.current.get(key);if(!e||r&&r.expiresAt>Date.now())return;void loadOne(e).then(publish);};
 inspectRef.current=inspect;setRefreshing(entries.length>0);
 const load=async()=>{epoch=await cacheContext(fingerprint);if(ctrl.signal.aborted)return;
 const retained=await Promise.all(entries.map(async e=>[e.key,await readDisplaySnapshot<ColonyObservation>(epoch,'colony:'+e.key)] as const));if(ctrl.signal.aborted)return;
 for(const [key,r] of retained){const existing=snapshots.current.get(key);if(r&&r.value.observedAt===r.observedAt&&(!existing||existing.observedAt<r.observedAt))snapshots.current.set(key,r.value);}
 ready=true;publish();for(const k of requested)inspect(k);
 const needed=entries.filter(e=>{const r=snapshots.current.get(e.key);return !r||Date.now()-r.observedAt>=retainedCharacterMs||(explicit&&r.expiresAt<=Date.now());});let cursor=0;
 const worker=async()=>{while(!ctrl.signal.aborted&&cursor<needed.length){const e=needed[cursor++];if(snapshots.current.get(e.key)?.expiresAt!>Date.now())continue;await loadOne(e);}};
 await Promise.all(Array.from({length:Math.min(3,needed.length)},worker));if(ctrl.signal.aborted)return;if(timer!==undefined)clearTimeout(timer);timer=undefined;publish();setRefreshing(false);if(!entries.length&&esi.characters.length)return;
 const alerts=entries.flatMap(e=>{const r=snapshots.current.get(e.key);if(!r)return [];const ends=r.pins.flatMap(p=>p.extractor&&p.expiry!==null?[p.expiry]:[]);return ends.length?[{key:e.key,label:e.c.name+' · '+(r.name??e.p.type),expiresAt:r.expiresAt,programEnd:Math.min(...ends)}]:[];});onPlanetAlerts({fingerprint,entries:alerts});
 };void load();return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);inspectRef.current=()=>{};};
 },[fingerprint,entryKey,esi.planetaryRefreshVersion]);
 useEffect(()=>{if(!visible){returnKey.current=null;setSelected(null);setTab('capacity');return;}setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[visible]);
 const open=(key:string)=>{inspectRef.current(key);returnKey.current=key;returnScroll.current=window.scrollY;setSelected(key);window.scrollTo(0,0);};
 useEffect(()=>{if(!selected&&returnKey.current){const key=returnKey.current;returnKey.current=null;document.querySelector<HTMLElement>('[data-planet-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});window.scrollTo(0,returnScroll.current);}},[selected]);
 const planSlots=useMemo(()=>{if(!plan||!recipes)return undefined;const slots=new Map<string,PlannedPlanet[]>(),distributed=new Map<number,number>();for(const allocation of assignPilots(profiles,plan.jobs,recipes)){const j=plan.jobs.find(x=>x.id===allocation.id),r=recipes.get(allocation.id);if(!j||!r)continue;const prior=distributed.get(j.id)??0,items=slots.get(allocation.pilot)??[];for(let i=0;i<allocation.planets;i++){const cycles=Math.floor(j.cycles/j.planets)+(prior+i<j.cycles%j.planets?1:0);items.push({id:j.id,tier:r.tier,output:cycles*r.output.quantity,hours:plan.windows.get(j.id)??j.hours});}distributed.set(j.id,prior+allocation.planets);slots.set(allocation.pilot,items);}return slots;},[plan,profiles,recipes]);
 const changeTab=(value:'capacity'|'monitor')=>{returnKey.current=null;setSelected(null);setTab(value);};
 if(!visible)return null;
 return <><nav className="planetary-nav" aria-label={t('Secciones Planetary','Planetary sections')}><button type="button" aria-pressed={tab==='capacity'&&!selected} onClick={()=>changeTab('capacity')}>{t('Capacidad Planetaria','Planetary Capacity')}</button><button type="button" data-planet-key="matrix" aria-pressed={tab==='monitor'||!!selected} onClick={()=>changeTab('monitor')}>{t('Monitor Planetario','Planetary Monitor')}</button></nav>{(selected||tab==='monitor')&&<PIMonitor key={selected??'matrix'} esi={esi} names={names} recipes={recipes} volumes={volumes} capacities={capacities} copy={copy} t={t} observations={results} pending={pending} failures={failures} inspectPlanet={key=>inspectRef.current(key)} now={now} refreshing={refreshing} refreshObservations={esi.refreshPlanetary} initialPlanet={selected??undefined} back={()=>setSelected(null)}/>}<div hidden={!!selected||tab!=='capacity'}><AcquisitionSettings settings={settings} profiles={profiles} esi={esi} save={save} t={t} openPlanet={open} observations={results} now={now} names={names} recipes={recipes} planSlots={planSlots} resetPlan={resetPlan} planName={planName}/></div></>;
}
