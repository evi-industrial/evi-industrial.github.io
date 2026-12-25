import type {Requirement} from '../engine.ts';
export type Review={at:number;scope:string;signature:string;rows:{id:number;needed:number;allocated:number}[]};
export type ProjectHistory=Record<string,Review[]>;
export function validateHistory(raw:unknown):ProjectHistory{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid history');
 const out:ProjectHistory={};
 for(const [id,reviews] of Object.entries(raw) as [string,Review[]][]){
  if(!id||!Array.isArray(reviews)||reviews.length>20)throw Error('Invalid project reviews');
  let last=-1;
  for(const r of reviews){if(!Number.isSafeInteger(r.at)||r.at<=last||typeof r.scope!=='string'||!r.scope||typeof r.signature!=='string'||!Array.isArray(r.rows))throw Error('Invalid review');last=r.at;const seen=new Set<number>();for(const row of r.rows){if(!Number.isSafeInteger(row.id)||row.id<=0||seen.has(row.id)||!Number.isSafeInteger(row.needed)||row.needed<=0||!Number.isSafeInteger(row.allocated)||row.allocated<0||row.allocated>row.needed)throw Error('Invalid review row');seen.add(row.id);}}
  out[id]=structuredClone(reviews);
 }
 return out;
}
export function recordReview(history:ProjectHistory,id:string,rows:readonly Requirement[],scope:string,signature:string,at:number):ProjectHistory{
 if(!rows.length||rows.some(r=>r.available===null||r.remaining===null))return history;
 const next:Review={at,scope,signature,rows:rows.map(r=>({id:r.id,needed:r.quantity,allocated:r.available!})).sort((a,b)=>a.id-b.id)};
 const previous=history[id]?.at(-1);
 if(previous&&previous.at>=at)return history;
 return validateHistory({...history,[id]:[...(history[id]??[]),next].slice(-20)});
}
export function reviewDelta(before:Review|undefined,after:Review|undefined){
 if(!before||!after||before.scope!==after.scope||before.signature!==after.signature||after.at<=before.at||JSON.stringify(before.rows.map(r=>[r.id,r.needed]))!==JSON.stringify(after.rows.map(r=>[r.id,r.needed])))return null;
 const old=new Map(before.rows.map(r=>[r.id,r.allocated]));
 return after.rows.flatMap(r=>{const change=r.allocated-old.get(r.id)!;return change?[{id:r.id,change}]:[];});
}
