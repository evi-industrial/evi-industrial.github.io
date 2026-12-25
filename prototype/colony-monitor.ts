// Read-only observation. No simulated inventory, yield or factory activity is asserted.
export type Pin={id:number;typeId:number;contents:{id:number;quantity:number}[]|null;expiry:number|null;install:number|null;lastCycle:number|null;extractor:{product:number|null;heads:number|null;cycle:number|null;quantity:number|null}|null;schematic:number|null};
export type ColonyObservation={name:string|null;systemName?:string|null;pins:Pin[];observedAt:number;expiresAt:number};
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function readColonyLayout(raw:unknown):Pin[]{const pins=(raw as {pins?:unknown})?.pins;if(!Array.isArray(pins))throw Error('Invalid colony layout');const seen=new Set<number>();return pins.map(p=>{if(!p||!positive(p.pin_id)||!positive(p.type_id)||seen.has(p.pin_id))throw Error('Invalid pin');seen.add(p.pin_id);const contents=p.contents===undefined?null:Array.isArray(p.contents)&&p.contents.every((c:any)=>positive(c.type_id)&&nonnegative(c.amount??c.quantity))?p.contents.map((c:any)=>({id:c.type_id,quantity:c.amount??c.quantity})):(()=>{throw Error('Invalid pin contents');})();const e=p.extractor_details;return {id:p.pin_id,typeId:p.type_id,contents,expiry:date(p.expiry_time),install:date(p.install_time),lastCycle:date(p.last_cycle_start),extractor:e?{product:positive(e.product_type_id)?e.product_type_id:null,heads:Array.isArray(e.heads)?e.heads.length:null,cycle:positive(e.cycle_time)?e.cycle_time:null,quantity:nonnegative(e.qty_per_cycle)?e.qty_per_cycle:null}:null,schematic:positive(p.factory_details?.schematic_id)?p.factory_details.schematic_id:positive(p.schematic_id)?p.schematic_id:null};});}
export function extractorState(pin:Pin,now:number){if(!pin.extractor||pin.expiry===null)return 'unknown';return pin.expiry<=now?'expired':'scheduled';}
export function colonyStatus(observation:ColonyObservation|undefined,now:number){if(!observation||observation.expiresAt<=now)return {state:'unknown' as const,remaining:null};const extractors=observation.pins.filter(p=>p.extractor);const ends=extractors.flatMap(p=>p.expiry===null?[]:[p.expiry]);return {state:ends.some(e=>e<=now)?'expired' as const:ends.length?'scheduled' as const:'unknown' as const,remaining:ends.length?Math.max(0,Math.min(...ends)-now):null};}

export function contentsVolume(contents:Pin['contents'],volumes:ReadonlyMap<number,number>){if(contents===null||contents.some(c=>!volumes.has(c.id)))return null;const value=contents.reduce((n,c)=>n+c.quantity*volumes.get(c.id)!,0);return Number.isFinite(value)?Math.round(value*1000)/1000:null;}

/** Fraction of the recorded extractor program elapsed, not actual production or cycle progress. */
export function programProgress(pin:Pin,now:number):number|null{
 if(!pin.extractor||pin.install===null||pin.expiry===null||pin.expiry<=pin.install||!Number.isFinite(now))return null;
 return Math.max(0,Math.min(1,(now-pin.install)/(pin.expiry-pin.install)));
}
export function monitorSummary(rows:{capacity:number|null;colonies:number|null}[],observations:(ColonyObservation|null|undefined)[],now:number){
 const capacity=rows.every(r=>r.capacity!==null)?rows.reduce((n,r)=>n+r.capacity!,0):null;
 const used=rows.every(r=>r.colonies!==null)?rows.reduce((n,r)=>n+r.colonies!,0):null;
 const expired=observations.reduce((n,r)=>n+(r&&r.expiresAt>now?r.pins.filter(p=>extractorState(p,now)==='expired').length:0),0);
 const pending=observations.filter(r=>!r||r.expiresAt<=now||r.pins.some(p=>p.extractor&&p.expiry===null)).length;
 return {capacity,used,available:capacity!==null&&used!==null&&rows.every(r=>r.colonies!<=r.capacity!)?capacity-used:null,expired,pending};
}

/** Only canonical, known facility names are classified; absence of details alone does not imply idle. */
export type FacilityKind='command'|'extractor'|'basic'|'advanced'|'high-tech'|'storage'|'launchpad'|'unknown';
export function facilityKind(name:string|undefined):FacilityKind{
 if(!name)return 'unknown';
 if(name.endsWith(' Command Center'))return 'command';
 if(name.endsWith(' Extractor Control Unit'))return 'extractor';
 if(name.endsWith(' Basic Industry Facility'))return 'basic';
 if(name.endsWith(' Advanced Industry Facility'))return 'advanced';
 if(name.endsWith(' High-Tech Production Plant')||name.endsWith(' High-Tech Industry Facility'))return 'high-tech';
 if(name.endsWith(' Storage Facility'))return 'storage';
 if(name.endsWith(' Launchpad'))return 'launchpad';
 return 'unknown';
}
export function storageSnapshot(pin:Pin,names:ReadonlyMap<number,string>,capacities:ReadonlyMap<number,number>,volumes:ReadonlyMap<number,number>){
 const kind=facilityKind(names.get(pin.typeId));
 if(!['command','storage','launchpad'].includes(kind))return null;
 const capacity=capacities.get(pin.typeId)??null,used=contentsVolume(pin.contents,volumes);
 return {capacity,used,free:capacity!==null&&used!==null&&used<=capacity?Math.round((capacity-used)*1000)/1000:null,fraction:capacity!==null&&capacity>0&&used!==null&&used<=capacity?used/capacity:null};
}
// EVE University Planetary Buildings, Command Center and Structure Properties tables.
// Static budgets by upgrade level; installed pin/head subtotal deliberately excludes every planetary link.
const centerBudget=[[1675,6000],[7057,9000],[12136,12000],[17215,15000],[21315,17000],[25415,19000]] as const;
const load={command:[0,0],extractor:[400,2600],basic:[200,800],advanced:[500,700],'high-tech':[1100,400],storage:[500,700],launchpad:[3600,700]} as const;
export function colonyResources(pins:readonly Pin[],level:number,names:ReadonlyMap<number,string>){
 const hasCenter=pins.filter(p=>facilityKind(names.get(p.typeId))==='command').length===1;
 const budget=hasCenter&&Number.isInteger(level)&&level>=0&&level<centerBudget.length?centerBudget[level]:null;
 let cpu=0,power=0,complete=true;
 for(const p of pins){const kind=facilityKind(names.get(p.typeId));if(kind==='unknown'){complete=false;continue;}const [c,w]=load[kind];cpu+=c;power+=w;if(kind==='extractor'){const h=p.extractor?.heads;if(h===null||h===undefined||h<0||h>10){complete=false;continue;}cpu+=110*h;power+=550*h;}}
 return {cpuBudget:budget?.[0]??null,powerBudget:budget?.[1]??null,cpuSubtotal:complete?cpu:null,powerSubtotal:complete?power:null};
}
export function observedExtractorPresence(pins:readonly Pin[],names:ReadonlyMap<number,string>):'present'|'none'|'unknown'{
 if(pins.some(p=>p.extractor||facilityKind(names.get(p.typeId))==='extractor'))return 'present';
 return pins.every(p=>facilityKind(names.get(p.typeId))!=='unknown')?'none':'unknown';
}
