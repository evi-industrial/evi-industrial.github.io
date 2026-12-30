import {parseISK} from '../interactions.ts';
import type {Expense} from '../accounting.ts';
import {saleLedger} from '../engine.ts';
import type {Requirement,SaleChannel} from '../engine.ts';
export type FinanceSettings={taxMode?:'auto'|'manual';salesTaxBps:number;salesBrokerBps:number;privateContractFee:string;purchaseChannel:'direct'|'instant-market'|'buy-order'|'private-contract'|'received-contract';purchaseContractFee?:string;purchaseBrokerBps:number;freight:string;other:string};
export const financeDefaults:FinanceSettings={salesTaxBps:337,salesBrokerBps:150,privateContractFee:'10000',purchaseChannel:'direct',purchaseBrokerBps:150,freight:'0',other:'0'};
const bps=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=10000;
export function validateFinance(raw:unknown):FinanceSettings{
 if(!raw||typeof raw!=='object')throw Error('Invalid finance settings');
 const f=raw as FinanceSettings;
 if(f.taxMode!==undefined&&f.taxMode!=='auto'&&f.taxMode!=='manual')throw Error('Invalid tax mode');
 if(![f.salesTaxBps,f.salesBrokerBps,f.purchaseBrokerBps].every(bps)||!['direct','instant-market','buy-order','private-contract','received-contract'].includes(f.purchaseChannel)||[f.privateContractFee,f.freight,f.other].some(x=>typeof x!=='string'))throw Error('Invalid financial inputs');
 for(const v of [f.privateContractFee,f.freight,f.other])parseISK(v);if(f.purchaseContractFee!==undefined){if(typeof f.purchaseContractFee!=='string')throw Error('Invalid purchase contract fee');parseISK(f.purchaseContractFee);}
 return {...(f.taxMode===undefined?{}:{taxMode:f.taxMode}),salesTaxBps:f.salesTaxBps,salesBrokerBps:f.salesBrokerBps,privateContractFee:f.privateContractFee,purchaseChannel:f.purchaseChannel,...(f.purchaseContractFee===undefined?{}:{purchaseContractFee:f.purchaseContractFee}),purchaseBrokerBps:f.purchaseBrokerBps,freight:f.freight,other:f.other};
}
// CCP: 7.5% base, Accounting reduces by 11% per active level. Retain existing basis-point display precision; estimates, no standings/venue inferred.
export function resolveTradingFinance(value:FinanceSettings|undefined,level:number|undefined){const f=value??financeDefaults,mode=value?.taxMode??(value?'manual':'auto'),accounting=level!==undefined&&Number.isInteger(level)&&level>=0&&level<=5?level:undefined;return {mode,accounting:mode==='auto'?accounting:undefined,finance:mode==='auto'&&accounting!==undefined?{...f,salesTaxBps:Math.floor(750*(100-11*accounting)/100)}:f};}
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
 if(f.purchaseChannel==='private-contract'){if(rows.some(r=>r.remaining===null))complete=false;else if(rows.some(r=>(r.remaining??0)>0)){const amount=parseISK(f.purchaseContractFee??'10000');if(amount>0n)expenses.push({id:'purchase-contract',label:'Private purchase contract',amount,paid:false});}}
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

/** Physical cargo breakdown; market traded quantity is never an input. */
export function cargoBreakdown(rows:readonly Requirement[],volumes:ReadonlyMap<number,number>){
 return rows.filter(r=>r.remaining===null||r.remaining>0).map(r=>{
  const volume=volumes.get(r.id);
  const valid=volume!==undefined&&Number.isFinite(volume)&&volume>=0&&Number.isSafeInteger(Math.round(volume*1e6));
  const total=valid&&r.remaining!==null?Number(BigInt(r.remaining)*BigInt(Math.round(volume!*1e6)))/1e6:null;
  return {id:r.id,name:r.name,quantity:r.remaining,unitVolume:valid?volume!:null,totalVolume:total};
 });
}
/** Smallest unit price (ISK cents) for net proceeds >= economic costs, using exactly the sale ledger. */
export function breakEvenPrice(units:number,cost:bigint,channel:SaleChannel,f:FinanceSettings):bigint|null{
 if(!Number.isSafeInteger(units)||units<=0||cost<0n)return null;
 const net=(p:bigint)=>saleLedger(BigInt(units)*p,channel,f.salesTaxBps,f.salesBrokerBps,parseISK(f.privateContractFee)).net;
 const combined=channel==='market-order'?f.salesTaxBps+f.salesBrokerBps:channel==='instant-market'?f.salesTaxBps:0;
 if(combined>=10000)return null;
 if(net(0n)>=cost)return 0n;
 let lo=0n,hi=1n;
 while(net(hi)<cost){hi*=2n;if(hi>10n**30n)return null;}
 // The independent rounded market charges may jump together by one cent. Binary search is exact
 // for >=2 gross cents per unit; for one unit, scan a bounded rounding window around the threshold.
 while(lo+1n<hi){const mid=(lo+hi)/2n;if(net(mid)>=cost)hi=mid;else lo=mid;}
 if(units===1&&channel==='market-order'&&f.salesTaxBps&&f.salesBrokerBps){const window=ceilDiv(20000n,BigInt(10000-combined))+2n;for(let p=hi>window?hi-window:0n;p<hi;p++)if(net(p)>=cost)return p;}
 return hi;
}

export function materialCouriers(rows:readonly Requirement[],volumes:ReadonlyMap<number,number>,sellPrices:ReadonlyMap<number,bigint>,selected:readonly number[]){
 const ids=new Set(selected),items=rows.filter(r=>r.remaining!==0).map(r=>({id:r.id,name:r.name,quantity:r.remaining,selected:ids.has(r.id),...estimateCourier([r],volumes,sellPrices)}));
 const chosen=items.filter(r=>r.selected),other=items.filter(r=>!r.selected);
 const sumNumber=(a:typeof items,k:'volume'|'contracts')=>a.some(r=>r[k]===null)?null:a.reduce((n,r)=>n+r[k]!,0);
 const sumMoney=(a:typeof items,k:'collateral'|'cost')=>a.some(r=>r[k]===null)?null:a.reduce((n,r)=>n+r[k]!,0n);
 return {items,volume:sumNumber(chosen,'volume'),contracts:sumNumber(chosen,'contracts'),collateral:sumMoney(chosen,'collateral'),cost:sumMoney(chosen,'cost'),otherVolume:sumNumber(other,'volume'),selectedCount:chosen.length};
}
