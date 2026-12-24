import {allocate,requirements,saleLedger,shoppingCopy} from '../engine.ts';
import {accountProject} from '../accounting.ts';
import {helium} from '../helium.ts';
import {resolvePrice,parseISK} from '../interactions.ts';
import type {Overrides} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
export type Draft={runs:number;me:number;te:number;manual:Overrides};
export const initialDraft:Draft={runs:200,me:10,te:20,manual:{}};
export const initialStock:Inventory={status:'confirmed',stationId:'demo',quantities:{16274:60000,16273:63000}};
export const automatic:Overrides=Object.fromEntries(helium.materials.map(m=>[m.id,'100.00']));
export const settingsPrices:Overrides={16274:'120.00'};
export const storageKey='eim.development.slice.v1';
export function readDraft(storage:Pick<Storage,'getItem'>):Draft {
  const raw=storage.getItem(storageKey);if(raw===null)return initialDraft;
  const d=JSON.parse(raw) as Draft;
  if(!Number.isSafeInteger(d.runs)||d.runs<1||d.runs>100000||!Number.isInteger(d.me)||d.me<0||d.me>10||!Number.isInteger(d.te)||d.te<0||d.te>20||d.te%2!==0||!d.manual||typeof d.manual!=='object'||Array.isArray(d.manual))throw Error('Invalid draft');
  const manual:Overrides={};for(const m of helium.materials)if(Object.hasOwn(d.manual,m.id)){parseISK(d.manual[m.id]);manual[m.id]=d.manual[m.id];}
  return {runs:d.runs,me:d.me,te:d.te,manual};
}
export function buildModel(d:Draft,inventory:Inventory,channel:SaleChannel,context?:{rows:Requirement[];settingsPrices:Overrides}){
  if(!Number.isInteger(d.te)||d.te<0||d.te>20)throw RangeError('Invalid TE');
  const rows=(context?.rows??allocate(requirements(helium,d.runs,d.me),inventory,'demo')).map(r=>({...r,price:resolvePrice(r.id,d.manual,context?.settingsPrices??settingsPrices,automatic)}));
  const prices=Object.fromEntries(rows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const units=d.runs*helium.output;
  const sale=saleLedger(BigInt(units)*100000n,channel,337,150,1000000n);
  const ledger=accountProject(rows,[],prices,[{id:'installation',label:'Installation',amount:500000n,paid:false}],sale.net);
  // Base blueprint duration from the pinned legacy recipe: 900 seconds per run.
  // TE only; excludes skills, facility bonuses and queue delays.
  const durationSeconds=Math.ceil(900*d.runs*(100-d.te)/100);
  return {rows,units,durationSeconds,sale,ledger,copy:shoppingCopy(rows),complete:rows.filter(r=>r.remaining===0).length};
}
