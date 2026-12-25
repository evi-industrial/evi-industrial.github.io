import {parseISK} from '../interactions.ts';
import type {PurchasedLot,Expense} from '../accounting.ts';
import type {Requirement} from '../engine.ts';
export type Purchase={id:string;typeId:number;stationId:string;quantity:number;unitPrice:string;fee:string;received:boolean;recordedAt:number};
const pos=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function validatePurchases(raw:unknown):Purchase[]{
 if(!Array.isArray(raw)||raw.length>10000)throw Error('Invalid purchases');
 const seen=new Set<string>();
 return raw.map(x=>{
  if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id||seen.has(x.id)||!pos(x.typeId)||!pos(x.quantity)||typeof x.stationId!=='string'||!x.stationId||typeof x.unitPrice!=='string'||typeof x.fee!=='string'||typeof x.received!=='boolean'||!Number.isSafeInteger(x.recordedAt)||x.recordedAt<0)throw Error('Invalid purchase');
  parseISK(x.unitPrice);parseISK(x.fee);seen.add(x.id);
  return {id:x.id,typeId:x.typeId,stationId:x.stationId,quantity:x.quantity,unitPrice:x.unitPrice,fee:x.fee,received:x.received,recordedAt:x.recordedAt};
 });
}
export function purchaseValue(p:Purchase){return BigInt(p.quantity)*parseISK(p.unitPrice)+parseISK(p.fee);}
export function reconcilePurchases(rows:readonly Requirement[],purchases:readonly Purchase[],stationId:string){
 const stock=new Map(rows.map(r=>[r.id,r.available??0]));
 const lots:PurchasedLot[]=[],expenses:Expense[]=[],reconciliation:{purchase:Purchase;matched:number;unmatched:number;amount:bigint}[]=[];
 let recordedSpend=0n,unreconciled=0n;
 // A purchase is a cost record, not a new inventory observation. Only explicitly received,
 // station-matched quantities within this project's existing physical allocation can be matched.
 for(const p of validatePurchases(purchases).sort((a,b)=>a.recordedAt-b.recordedAt||a.id.localeCompare(b.id))){
  const unitCost=parseISK(p.unitPrice),fee=parseISK(p.fee),amount=purchaseValue(p);recordedSpend+=amount;
  const matched=p.received&&p.stationId===stationId?Math.min(stock.get(p.typeId)??0,p.quantity):0;
  if(matched){stock.set(p.typeId,stock.get(p.typeId)!-matched);lots.push({id:p.id,typeId:p.typeId,quantity:matched,unitCost});}
  // Allocate fees proportionally, using integer cents. Preserve the remainder as unallocated cash.
  const matchedFee=fee*BigInt(matched)/BigInt(p.quantity);
  if(matchedFee>0n)expenses.push({id:'purchase-fee:'+p.id,label:'Purchase fee',amount:matchedFee,paid:true});
  const unmatched=p.quantity-matched;
  unreconciled+=BigInt(unmatched)*unitCost+fee-matchedFee;
  reconciliation.push({purchase:p,matched,unmatched,amount});
 }
 return {lots,expenses,reconciliation,recordedSpend,unreconciled,complete:reconciliation.every(r=>r.unmatched===0)};
}
