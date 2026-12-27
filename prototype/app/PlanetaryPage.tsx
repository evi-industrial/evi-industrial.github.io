import {useEffect,useRef,useState} from 'react';
import type {ColonyObservation} from '../colony-monitor.ts';
import type {PIRecipe} from '../acquisition-data.ts';
import type {PIProfile} from '../pi.ts';
import type {DemoSettings} from './workspace.ts';
import type {useEsi} from './useEsi.ts';
import {AcquisitionSettings} from './AcquisitionSettings.tsx';
import {PIMonitor} from './PIMonitor.tsx';
type T=(es:string,en:string)=>string;
export function PlanetaryPage({settings,profiles,esi,save,t,names,recipes,volumes,capacities,copy}:{settings:DemoSettings;profiles:readonly PIProfile[];esi:ReturnType<typeof useEsi>;save:(s:Partial<DemoSettings>)=>void;t:T;names:ReadonlyMap<number,string>;recipes?:ReadonlyMap<number,PIRecipe>;volumes?:ReadonlyMap<number,number>;capacities?:ReadonlyMap<number,number>;copy:(s:string)=>void}){
 const [selected,setSelected]=useState<string|null>(null);
 const returnKey=useRef<string|null>(null),returnScroll=useRef(0);
 const open=(key:string)=>{returnKey.current=key;returnScroll.current=window.scrollY;setSelected(key);window.scrollTo(0,0);};
 useEffect(()=>{if(!selected&&returnKey.current){const key=returnKey.current;returnKey.current=null;document.querySelector<HTMLElement>('[data-planet-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});window.scrollTo(0,returnScroll.current);}},[selected]);
 const snapshots=useRef(new Map<string,ColonyObservation|null>());
 const fingerprint=esi.characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 useEffect(()=>{snapshots.current.clear();setSelected(null);},[fingerprint]);
 if(selected)return <PIMonitor esi={esi} names={names} recipes={recipes} volumes={volumes} capacities={capacities} copy={copy} t={t} snapshots={snapshots.current} initialPlanet={selected==='matrix'?undefined:selected} back={()=>setSelected(null)}/>;
 return <AcquisitionSettings mode="planetary" settings={settings} profiles={profiles} esi={esi} save={save} t={t} openPlanet={open} openMonitor={()=>open('matrix')}/>;
}
