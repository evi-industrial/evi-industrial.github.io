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

/** Planning projection, not measured production. Based on CCP's documented extractor
 * curve (dogma 1683/1687 reference values). ESI cycle_time is seconds.
 * Integer truncation follows the C# example; the other documented implementation
 * differs at exact integer boundaries. Missing or malformed programs remain unknown.
 * https://developers.eveonline.com/docs/guides/pi/
 */
export function extractionForecast(pin:Pin,now:number){
 const e=pin.extractor;
 if(!e||e.product===null||e.quantity===null||!Number.isSafeInteger(e.quantity)||e.quantity<0||e.cycle===null||e.cycle<900||e.cycle%900!==0||pin.install===null||pin.expiry===null||!Number.isFinite(now))return null;
 const duration=(pin.expiry-pin.install)/1000,count=duration/e.cycle;
 if(!Number.isInteger(count)||count<1||count>1344||duration>14*86400)return null;
 const width=e.cycle/900,phase=e.quantity**0.7,values:number[]=[];
 for(let i=0;i<count;i++){const t=(i+0.5)*width,decay=e.quantity/(1+0.012*t),noise=Math.max(0,(Math.cos(phase+t/12)+Math.cos(phase/2+t/5)+Math.cos(t/2))/3);const output=Math.floor(width*decay*(1+0.8*noise));if(!Number.isSafeInteger(output)||output<0)return null;values.push(output);}
 const total=values.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(total))return null;
 const elapsed=Math.max(0,Math.min(count,Math.floor((now-pin.install)/(e.cycle*1000))));
 const active=now>=pin.install&&now<pin.expiry;
 return {values,total,averageHourly:Math.floor(total*3600/duration),completedCycles:elapsed,currentCycle:active?elapsed+1:null,currentOutput:active?values[elapsed]:null,remainingOutput:values.slice(elapsed).reduce((a,b)=>a+b,0),cycleFraction:active?((now-pin.install)%(e.cycle*1000))/(e.cycle*1000):null};
}
