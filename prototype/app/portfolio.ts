import {buildModel,recipeFor} from './model.ts';
import {activeAllocations} from './workspace.ts';
import type {Workspace} from './workspace.ts';
import type {Inventory} from '../engine.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {PublicIndustryData} from '../industry-data.ts';
import type {MarketQuote,Reference} from '../market.ts';
import {reserveBlueprints} from './blueprint-reservations.ts';
import type {Revision,BlueprintRecord,IndustryJob} from '../esi-production-assets.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
export type PortfolioInputs={now:number;quotes:ReadonlyMap<number,MarketQuote>;industryData:PublicIndustryData|null;blueprints?:Revision<BlueprintRecord[]>;jobs?:Revision<IndustryJob[]>};
export function portfolio(w:Workspace,inventory:Inventory,c:CurrentCatalog,inputs:PortfolioInputs){
 const plans=w.plans.filter(p=>p.active),settings=w.settings;
 const reservations=settings.esiSelection&&settings.productionPilot&&settings.productionStation?reserveBlueprints(plans.map(p=>({id:p.id,recipe:recipeFor(p.draft,c),runs:p.draft.runs,me:p.draft.me,te:p.draft.te,intent:p.draft.blueprint})),settings.productionStation,inputs.blueprints,inputs.jobs,inputs.now):new Map();
 const allocations=activeAllocations(w,inventory,c);
 const mode=settings.esiSelection?'live':settings.marketMode??'demo';
 const market={mode,quotes:inputs.quotes,buy:settings.buyReference??'jita-buy' as Reference,sell:settings.sellReference??'jita-buy' as Reference,now:inputs.now};
 const seen=new Set<string>(),duplicate=new Set<string>();
 for(const p of plans)for(const lot of p.draft.purchases??[]){if(seen.has(lot.id))duplicate.add(lot.id);seen.add(lot.id);}
 const projects=allocations.map(a=>{const p=plans.find(p=>p.id===a.id)!;const reservation=reservations.get(p.id);
  const model=buildModel(p.draft,inventory,settings.channel,{rows:a.rows,componentPlan:a.graph,finance:settings.finance,catalog:c,profile:settings.industryProfiles?.[p.draft.recipeKey??defaultRecipeKey],settingsPrices:mode==='live'?settings.livePrices??{}:settings.prices,market,industryData:inputs.industryData,reservedBlueprints:reservation?.status==='known'?reservation.reserved:0});
  return {id:p.id,model};
 });
 const complete=projects.filter(p=>p.model.ledger.totals!==null&&p.model.sale!==null).length;
 if(!projects.length||complete!==projects.length||duplicate.size)return {projects,complete,total:null,duplicatePurchases:duplicate.size};
 const total={spent:0n,pending:0n,owned:0n,economicCost:0n,economicProfit:0n,netRevenue:0n,futureNetCash:0n};
 for(const p of projects){const t=p.model.ledger.totals!;total.spent+=t.spent;total.pending+=t.pending;total.owned+=t.owned;total.economicCost+=t.economicCost;total.economicProfit+=t.economicProfit;total.netRevenue+=p.model.sale!.net;total.futureNetCash+=t.futureNetCash;}
 return {projects,complete,total:{...total,roiBps:total.economicCost===0n?null:total.economicProfit*10000n/total.economicCost},duplicatePurchases:0};
}
