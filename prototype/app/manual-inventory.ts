import {observedChanges} from '../reservations.ts';
import type {Snapshot,InventoryDelta} from '../reservations.ts';
export type ManualReview={observedAt:number;changes:InventoryDelta[]|null};
export type ManualStation={id:string;name:string;observedAt:number;quantities:Record<number,number>;reviews:ManualReview[]};
export type ManualStations=Record<string,ManualStation>;
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const nonnegative=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const stationKey=(name:string)=>'manual:'+name.trim();
export function parseInventory(text:string,names:ReadonlyMap<number,string>):Record<number,number>{
 if(text.length>1000000)throw Error('Inventory list too large');
 const byName=new Map<string,number>();const ambiguous=new Set<string>();
 for(const [id,name] of names){if(byName.has(name))ambiguous.add(name);else byName.set(name,id);}
 const out:Record<number,number>={};
 for(const line of text.split(/\r?\n/)){if(!line.trim())continue;const m=/^(.+?)\s+([0-9][0-9,]*)$/.exec(line.trim());if(!m)throw Error('Expected item name and quantity: '+line.slice(0,80));
  const raw=m[2];if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw))throw Error('Invalid quantity');
  const name=m[1],id=byName.get(name),quantity=Number(raw.replace(/,/g,''));
  if(id===undefined||ambiguous.has(name)||!nonnegative(quantity))throw Error('Unknown item or quantity: '+name);
  const total=(out[id]??0)+quantity;if(!nonnegative(total))throw Error('Quantity overflow');out[id]=total;
 }
 return out;
}
export function validateManualStations(raw:unknown):ManualStations{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid manual stations');const out:ManualStations={};
 for(const [id,s] of Object.entries(raw) as [string,ManualStation][]){
  if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.length>100||id!==stationKey(s.name)||s.id!==id||!nonnegative(s.observedAt)||!s.quantities||typeof s.quantities!=='object'||Array.isArray(s.quantities)||!Array.isArray(s.reviews)||s.reviews.length>20)throw Error('Invalid manual station');
  for(const [k,v] of Object.entries(s.quantities))if(!positive(Number(k))||String(Number(k))!==k||!nonnegative(v))throw Error('Invalid station quantity');
  let last=-1;for(const review of s.reviews){if(!nonnegative(review.observedAt)||review.observedAt<=last||review.observedAt>s.observedAt||(review.changes!==null&&(!Array.isArray(review.changes)||review.changes.some(c=>!positive(c.id)||!Number.isSafeInteger(c.change)||!c.change))))throw Error('Invalid manual review');last=review.observedAt;}
  out[id]=structuredClone(s);
 }
 return out;
}
export function manualSnapshot(s:ManualStation):Snapshot{return {status:'confirmed',stationId:s.id,quantities:s.quantities,observedAt:s.observedAt,scope:'manual-full-station'};}
export function applyManualInventory(stations:ManualStations,name:string,quantities:Record<number,number>,now:number){
 const clean=name.trim(),id=stationKey(clean),old=stations[id];
 if(!clean||clean.length>100||!nonnegative(now)||(old&&now<=old.observedAt))throw Error('Invalid inventory observation');
 const next:ManualStation={id,name:clean,observedAt:now,quantities:{...quantities},reviews:[]};
 const changes=old?observedChanges(manualSnapshot(old),manualSnapshot(next)):null;
 next.reviews=[...(old?.reviews??[]),{observedAt:now,changes}].slice(-20);
 const all=validateManualStations({...stations,[id]:next});return {stations:all,stationId:id};
}
