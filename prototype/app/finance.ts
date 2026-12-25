import {parseISK} from '../interactions.ts';
import type {Expense} from '../accounting.ts';
import type {Requirement} from '../engine.ts';
export type FinanceSettings={salesTaxBps:number;salesBrokerBps:number;privateContractFee:string;purchaseChannel:'direct'|'instant-market'|'buy-order';purchaseBrokerBps:number;freight:string;other:string};
export const financeDefaults:FinanceSettings={salesTaxBps:337,salesBrokerBps:150,privateContractFee:'10000',purchaseChannel:'direct',purchaseBrokerBps:150,freight:'0',other:'0'};
const bps=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=10000;
export function validateFinance(raw:unknown):FinanceSettings{
 if(!raw||typeof raw!=='object')throw Error('Invalid finance settings');
 const f=raw as FinanceSettings;
 if(![f.salesTaxBps,f.salesBrokerBps,f.purchaseBrokerBps].every(bps)||!['direct','instant-market','buy-order'].includes(f.purchaseChannel)||[f.privateContractFee,f.freight,f.other].some(x=>typeof x!=='string'))throw Error('Invalid financial inputs');
 for(const v of [f.privateContractFee,f.freight,f.other])parseISK(v);
 return {salesTaxBps:f.salesTaxBps,salesBrokerBps:f.salesBrokerBps,privateContractFee:f.privateContractFee,purchaseChannel:f.purchaseChannel,purchaseBrokerBps:f.purchaseBrokerBps,freight:f.freight,other:f.other};
}
// Estimate one buy order per missing item, not a charge for direct or immediate trades.
// Paid purchase fees are supplied separately by purchase records.
export function procurementExpenses(rows:readonly Requirement[],prices:Readonly<Record<number,bigint>>,f:FinanceSettings){
 const expenses:Expense[]=[];let complete=true;
 if(f.purchaseChannel==='buy-order'&&f.purchaseBrokerBps>0){
  for(const r of rows){if(r.remaining===null){complete=false;continue;}if(!r.remaining)continue;const p=prices[r.id];if(p===undefined){complete=false;continue;}
   const gross=BigInt(r.remaining)*p;if(gross===0n)continue;
   const fee=(gross*BigInt(f.purchaseBrokerBps)+5000n)/10000n;
   expenses.push({id:'buy-broker:'+r.id,label:r.name,amount:fee<10000n?10000n:fee,paid:false});
  }
 }
 for(const [id,v,label] of [['freight',f.freight,'Freight'],['other',f.other,'Other expenses']] as const){const amount=parseISK(v);if(amount>0n)expenses.push({id,label,amount,paid:false});}
 return {expenses,complete};
}
