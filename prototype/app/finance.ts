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
export function procurementExpenses(rows:readonly Requirement[],prices:Readonly<Record<number,bigint>>,f:FinanceSettings,includeManualFreight=false){
 const expenses:Expense[]=[];let complete=true;
 if(f.purchaseChannel==='buy-order'&&f.purchaseBrokerBps>0){
  for(const r of rows){if(r.remaining===null){complete=false;continue;}if(!r.remaining)continue;const p=prices[r.id];if(p===undefined){complete=false;continue;}
   const gross=BigInt(r.remaining)*p;if(gross===0n)continue;
   const fee=(gross*BigInt(f.purchaseBrokerBps)+5000n)/10000n;
   expenses.push({id:'buy-broker:'+r.id,label:r.name,amount:fee<10000n?10000n:fee,paid:false});
  }
 }
 for(const [id,v,label] of [['freight',includeManualFreight?f.freight:'0','Freight'],['other',f.other,'Other expenses']] as const){const amount=parseISK(v);if(amount>0n)expenses.push({id,label,amount,paid:false});}
 return {expenses,complete};
}

export const courierDefaults={base:10000000n,perM3:653n,collateralPercent:1n,capacity:350000,rewardStep:1000000n};
export type CourierEstimate={volume:number|null;contracts:number|null;collateral:bigint|null;cost:bigint|null};
const ceilDiv=(a:bigint,b:bigint)=>(a+b-1n)/b;
/** SIGMA Freight: remaining material quantities only, raw Jita Sell collateral, rounded aggregate reward. */
export function estimateCourier(rows:readonly Requirement[],volumes:ReadonlyMap<number,number>,sellPrices:ReadonlyMap<number,bigint>):CourierEstimate{
 if(rows.some(r=>r.remaining===null))return {volume:null,contracts:null,collateral:null,cost:null};
 let microVolume=0n,collateralCents=0n,volumeKnown=true,collateralKnown=true;
 for(const r of rows){if(!r.remaining)continue;
  const volume=volumes.get(r.id),price=sellPrices.get(r.id);
  if(volume===undefined||!Number.isFinite(volume)||volume<0||!Number.isSafeInteger(Math.round(volume*1e6)))volumeKnown=false;
  else microVolume+=BigInt(r.remaining)*BigInt(Math.round(volume*1e6));
  if(price===undefined||price<0n)collateralKnown=false;else collateralCents+=BigInt(r.remaining)*price;
 }
 const collateral=ceilDiv(collateralCents,100n);
 const roundedVolume=ceilDiv(microVolume,1000000n);
 const volume=volumeKnown&&roundedVolume<=BigInt(Number.MAX_SAFE_INTEGER)?Number(roundedVolume):null;
 const contracts=volume===null?null:Math.ceil(volume/courierDefaults.capacity);
 if(contracts===null||!collateralKnown)return {volume,contracts,collateral:collateralKnown?collateral*100n:null,cost:null};
 if(contracts===0&&collateral===0n)return {volume,contracts,collateral:0n,cost:0n};
 const raw=BigInt(contracts)*courierDefaults.base+BigInt(volume!)*courierDefaults.perM3+ceilDiv(collateral*courierDefaults.collateralPercent,100n);
 return {volume,contracts,collateral:collateral*100n,cost:ceilDiv(raw,courierDefaults.rewardStep)*courierDefaults.rewardStep*100n};
}
