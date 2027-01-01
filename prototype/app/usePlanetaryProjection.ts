import {useMemo} from 'react';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {Requirement} from '../engine.ts';
import type {DemoSettings} from './workspace.ts';
import {defaultPISchedule,piDemand,reachablePI} from '../pi.ts';
import {optimizePI,defaultPIOptions,shoppingCost} from '../pi-optimizer.ts';
import {financeDefaults} from './finance.ts';
import {JitaMarket,reference,type Reference} from '../market.ts';
import {useMarketQuotes} from './useMarketQuotes.ts';
import {parseISK,resolvePrice} from '../interactions.ts';
import type {Overrides} from '../interactions.ts';
import {materialSide,type TableReferences} from './table-prices.ts';
type Inputs={catalog:CurrentCatalog;rows:readonly (Requirement&{price:{value:bigint|null}})[];settings:DemoSettings;side:Reference;itemReferences?:TableReferences;market:JitaMarket;manual:Overrides;settingsPrices:Overrides;active:boolean;strategyIntent?:'best'|'easy';pilotIds?:readonly string[];refreshRevision:number;freeIngredients:ReadonlyMap<number,number>};
export function usePlanetaryProjection({catalog,rows,settings,side,itemReferences,market,manual,settingsPrices,active,strategyIntent,pilotIds,refreshRevision,freeIngredients}:Inputs){
 const a=catalog.acquisition,requested=strategyIntent!==undefined;const profiles=useMemo(()=>{const all=settings.piProfiles??[];return pilotIds===undefined?all:all.filter(p=>pilotIds.includes(p.id));},[settings.piProfiles,pilotIds]);
 const pi=useMemo(()=>a?piDemand(rows,a.pi):null,[rows,a]);
 const ids=useMemo(()=>a&&pi?reachablePI(pi,a.pi).sort((x,y)=>x-y).join(','):'',[a,pi]);
 const {quotes:extra,status,refresh}=useMarketQuotes(market,ids,(active||requested)&&settings.marketMode==='live',refreshRevision,active);
 const now=Date.now(),finance=settings.finance??financeDefaults;
 const inputPrices=new Map<number,bigint>();
 if(a&&pi)for(const id of reachablePI(pi,a.pi)){const existing=rows.find(r=>r.id===id)?.price.value;const live=reference(extra.get(id),materialSide(itemReferences,id,side),now,true);const p=settings.marketMode==='live'?resolvePrice(id,manual,settingsPrices,live===undefined?{}:{[id]:live}).value:existing??resolvePrice(id,manual,settingsPrices,{}).value;if(p!=null)inputPrices.set(id,p);}
 const directPrices=new Map(rows.flatMap(r=>r.price.value===null?[]:[[r.id,r.price.value] as const]));
 const key=JSON.stringify({direct:[...directPrices].map(([id,p])=>[id,String(p)]),need:pi?[...pi]:null,prices:[...inputPrices].map(([id,p])=>[id,String(p)]),free:[...freeIngredients],profiles,schedule:settings.piSchedule??defaultPISchedule,options:settings.piOptions??defaultPIOptions,finance});
 const piPlan=useMemo(()=>{if(!a||!pi||(!requested&&pi.size!==0))return null;try{return optimizePI(pi,a.pi,profiles,settings.piSchedule??defaultPISchedule,settings.piOptions??defaultPIOptions,inputPrices,{brokerBps:finance.purchaseChannel==='buy-order'?finance.purchaseBrokerBps:0,logistics:settings.piOptions?.logistics===undefined?null:parseISK(settings.piOptions.logistics)},freeIngredients,directPrices);}catch{return null;}},[a,key,requested]);
 const selected=piPlan?.best,baseline=pi?shoppingCost(pi,directPrices,finance.purchaseChannel==='buy-order'?finance.purchaseBrokerBps:0):null;
 const previewExpiry=settings.marketMode==='live'?(extra.size?Math.min(...[...extra.values()].map(q=>q.expiresAt)):0):Number.MAX_SAFE_INTEGER;
 return {profiles,pi,piPlan,selected,baseline,inputPrices,extra,status,refresh,now,previewExpiry,key};
}
export type PlanetaryProjection=ReturnType<typeof usePlanetaryProjection>;
