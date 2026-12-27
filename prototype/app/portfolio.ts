import {stationForActivity} from './character-profile.ts';
import {buildModel,recipeFor,blueprintRequests} from './model.ts';
import {activeAllocations} from './workspace.ts';
import type {Workspace} from './workspace.ts';
import type {Inventory} from '../engine.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {PublicIndustryData} from '../industry-data.ts';
import type {MarketQuote,Reference} from '../market.ts';
import type {BlueprintReservation} from './blueprint-reservations.ts';
import {reserveBlueprints} from './blueprint-reservations.ts';
import type {Revision,BlueprintRecord,IndustryJob} from '../esi-production-assets.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
export type PortfolioInputs={allocations?:ReturnType<typeof activeAllocations>;now:number;allowStale?:boolean;quotes:ReadonlyMap<number,MarketQuote>;industryData:PublicIndustryData|null;blueprints?:Revision<BlueprintRecord[]>;jobs?:Revision<IndustryJob[]>};
export function portfolio(w:Workspace,inventory:Inventory,c:CurrentCatalog,inputs:PortfolioInputs){
 const plans=w.plans.filter(p=>p.active),settings=w.settings;
 const allocations=inputs.allocations??activeAllocations(w,inventory,c);
 const requests=plans.flatMap(p=>blueprintRequests(p.id,p.draft,recipeFor(p.draft,c),c,allocations.find(a=>a.id===p.id)?.graph));
 const reservations=settings.esiSelection&&settings.productionPilot?reserveBlueprints(requests,r=>stationForActivity(settings,r.recipe.activity)??'',inputs.blueprints,inputs.jobs,inputs.now,inputs.allowStale):new Map<string,BlueprintReservation>();
 const mode=settings.esiSelection?'live':settings.marketMode??'demo';
 const market={mode,quotes:inputs.quotes,buy:settings.buyReference??'jita-buy' as Reference,sell:settings.sellReference??'jita-buy' as Reference,now:inputs.now,allowStale:inputs.allowStale};
 const seen=new Set<string>(),duplicate=new Set<string>();
 for(const p of plans)for(const lot of p.draft.purchases??[]){if(seen.has(lot.id))duplicate.add(lot.id);seen.add(lot.id);}
 const projects=allocations.map(a=>{const p=plans.find(p=>p.id===a.id)!;const reservation=new Map<number,BlueprintReservation>();for(const request of requests.filter(r=>r.id.startsWith(p.id+':'))){const r=reservations.get(request.id);if(r)reservation.set(request.recipe.blueprintId,r);}
  const model=buildModel(p.draft,inventory,settings.channel,{rows:a.rows,componentPlan:a.graph,finance:settings.finance,catalog:c,profile:settings.industryProfiles?.[p.draft.recipeKey??defaultRecipeKey],profiles:settings.industryProfiles,settingsPrices:mode==='live'?settings.livePrices??{}:settings.prices,market,industryData:inputs.industryData,reservedBlueprints:reservation});
  return {id:p.id,model};
 });
 // Aggregate each metric only when every saved project has that metric.
 // Sale proceeds are independent of the availability of purchase and cost data.
 const sumKnown=(values:readonly (bigint|null|undefined)[])=>values.length&&values.every(v=>v!=null)?values.reduce<bigint>((n,v)=>n+v!,0n):null;
 const metrics={pending:duplicate.size?null:sumKnown(projects.map(p=>p.model.ledger.cash?.pending)),spent:duplicate.size?null:sumKnown(projects.map(p=>p.model.ledger.cash?.spent)),economicCost:duplicate.size?null:sumKnown(projects.map(p=>p.model.ledger.costs?.economicCost)),netRevenue:sumKnown(projects.map(p=>p.model.sale?.net)),futureNetCash:duplicate.size?null:sumKnown(projects.map(p=>p.model.sale&&p.model.ledger.cash?p.model.sale.net-p.model.ledger.cash.pending:null))};
 const complete=projects.filter(p=>p.model.ledger.totals!==null&&p.model.sale!==null).length;
 if(!projects.length||complete!==projects.length||duplicate.size)return {projects,complete,metrics,total:null,duplicatePurchases:duplicate.size};
 const total={spent:0n,pending:0n,owned:0n,economicCost:0n,economicProfit:0n,netRevenue:0n,futureNetCash:0n};
 for(const p of projects){const t=p.model.ledger.totals!;total.spent+=t.spent;total.pending+=t.pending;total.owned+=t.owned;total.economicCost+=t.economicCost;total.economicProfit+=t.economicProfit;total.netRevenue+=p.model.sale!.net;total.futureNetCash+=t.futureNetCash;}
 return {projects,complete,metrics,total:{...total,roiBps:total.economicCost===0n?null:total.economicProfit*10000n/total.economicCost},duplicatePurchases:0};
}
