import {calculateJob,baseEfficiency} from '../industry.ts';
import {blueprintRunChunks} from './blueprint-plan.ts';
import {financeDefaults,procurementExpenses,materialCouriers,cargoBreakdown,breakEvenPrice} from './finance.ts';
import type {FinanceSettings} from './finance.ts';
import {validatePurchases,reconcilePurchases} from './purchases.ts';
import type {Purchase} from './purchases.ts';
import {componentInputs,validateComponents,fullSupplyChain} from './component-plan.ts';
import {validateInventionAssumptions,reactionChainSelection} from './route-planner.ts';
import type {InventionAssumptions} from './route-planner.ts';
import type {ProductionPlan,ProductionJob} from '../production.ts';
import {blueprintPlan,validateBlueprint} from './blueprint-plan.ts';
import type {BlueprintReservation,BlueprintRequest} from './blueprint-reservations.ts';
import {exactISK} from '../interactions.ts';
import type {BlueprintIntent} from './blueprint-plan.ts';
import {allocate,requirements,saleLedger,shoppingCopy} from '../engine.ts';
import {accountProject} from '../accounting.ts';
import {helium} from '../helium.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import {plannedJobs,estimatedInstallation,estimatedGraphInstallation} from './industry-profile.ts';
import type {Profile} from './industry-profile.ts';
import type {PublicIndustryData} from '../industry-data.ts';
import {reference} from '../market.ts';
import type {MarketQuote,Reference} from '../market.ts';
import {resolvePrice,parseISK} from '../interactions.ts';
import type {Overrides} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
import {materialGroup,blueprintGroup,tableSide,materialSide,validateTableReferences,type TableReferences} from './table-prices.ts';
export type SalePriceChoice=Reference|'break-even'|'minimum-profit';
export type Draft={blank?:true;tableReferences?:TableReferences;salePriceChoice?:SalePriceChoice;saleMarkupPct?:number;courierIds?:number[];transport?:'courier'|'manual';runs:number;me:number;te:number;manual:Overrides;materialExcluded?:number[];piPurchaseExcluded?:number[];recipeKey?:string;salePrice?:string;installation?:string;blueprintRemoved?:number[];blueprintPrices?:Overrides;additionalBlueprintCost?:string|null;legacyCopyRuns?:number;components?:string[];purchases?:Purchase[];piStrategy?:'best'|'easy';piPilotIds?:string[];inventionAssumptions?:InventionAssumptions};
const fallback:IndustrialRecipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null};
export function recipeFor(d:Draft,c?:CurrentCatalog):IndustrialRecipe{const key=d.recipeKey??defaultRecipeKey;const r=c?.recipes.get(key)??(!c&&key===defaultRecipeKey?fallback:undefined);if(!r)throw Error('Recipe unavailable: '+key);return r;}
export function changeRecipe(d:Draft,key:string,c:CurrentCatalog):Draft{if(d.purchases?.length)throw Error('Keep recorded purchases in their original plan');const r=recipeFor({...d,recipeKey:key},c);return {...d,blank:undefined,recipeKey:key,me:r.activity==='reaction'?0:d.me,te:r.activity==='reaction'?0:d.te,manual:{},tableReferences:undefined,courierIds:undefined,transport:undefined,materialExcluded:undefined,piPurchaseExcluded:undefined,salePriceChoice:undefined,saleMarkupPct:undefined,salePrice:undefined,installation:undefined,blueprintRemoved:undefined,blueprintPrices:undefined,additionalBlueprintCost:undefined,legacyCopyRuns:undefined,components:reactionChainSelection(c,r,fullSupplyChain(c,r).keys,[])??[],purchases:undefined,piStrategy:undefined,piPilotIds:undefined,inventionAssumptions:undefined};}
export function demandFor(d:Draft,c?:CurrentCatalog,p?:Profile){const r=recipeFor(d,c);return p||d.legacyCopyRuns!==undefined?plannedJobs(r,d.runs,d.me,d.te,p,d.legacyCopyRuns).materials:requirements(r,d.runs,r.activity==='reaction'?0:d.me);}
export const initialDraft:Draft={runs:200,me:10,te:20,manual:{}};
export const initialStock:Inventory={status:'confirmed',stationId:'demo',quantities:{16274:60000,16273:63000}};
export const automatic:Overrides=Object.fromEntries(helium.materials.map(m=>[m.id,'100.00']));
export const settingsPrices:Overrides={16274:'120.00'};
export const storageKey='eim.development.slice.v1';
export function readDraft(storage:Pick<Storage,'getItem'>,catalog?:CurrentCatalog):Draft {
  const raw=storage.getItem(storageKey);if(raw===null)return initialDraft;
  const d=JSON.parse(raw) as Draft&{blueprint?:BlueprintIntent;componentBlueprintCost?:string};
  if(d.blank===true)return {blank:true,runs:Number.isSafeInteger(d.runs)&&d.runs>=1&&d.runs<=1000000?d.runs:1,me:Number.isInteger(d.me)&&d.me>=0&&d.me<=10?d.me:0,te:Number.isInteger(d.te)&&d.te>=0&&d.te<=20&&d.te%2===0?d.te:0,manual:{}};if(d.blank!==undefined)throw Error('Invalid blank draft');
  if(!Number.isSafeInteger(d.runs)||d.runs<1||d.runs>1000000||!Number.isInteger(d.me)||d.me<0||d.me>10||!Number.isInteger(d.te)||d.te<0||d.te>20||d.te%2!==0||!d.manual||typeof d.manual!=='object'||Array.isArray(d.manual))throw Error('Invalid draft');
  if(d.recipeKey!==undefined&&(typeof d.recipeKey!=='string'||!/^\d+:[mr]:\d+$/.test(d.recipeKey)))throw Error('Invalid recipe key');
  const tableReferences=validateTableReferences(d.tableReferences);
  const recipe=recipeFor(d,catalog);if(recipe.activity==='reaction'&&(d.me!==0||d.te!==0))throw Error('Invalid reaction efficiencies');
  if(d.transport!==undefined&&d.transport!=='courier'&&d.transport!=='manual')throw Error('Invalid transport mode');
  if(d.salePriceChoice!==undefined&&!['jita-buy','jita-sell','jita-split','fiko-split','break-even','minimum-profit'].includes(d.salePriceChoice))throw Error('Invalid sale choice');
  if(d.saleMarkupPct!==undefined&&(!Number.isInteger(d.saleMarkupPct)||d.saleMarkupPct<0||d.saleMarkupPct>100))throw Error('Invalid sale markup');
  if(d.salePrice!==undefined)parseISK(d.salePrice);
  if(d.installation!==undefined)parseISK(d.installation);
  const legacy=d.blueprint===undefined?undefined:validateBlueprint(d.blueprint,recipe);
  const components=d.components===undefined?undefined:catalog?validateComponents(catalog,recipe,d.components):d.components.length===0?[]:(()=>{throw Error('Component catalog missing');})();
  const allowedBlueprintIds=new Set([recipe.blueprintId,...(components??[]).map(k=>catalog?.recipes.get(k)?.blueprintId).filter((id):id is number=>id!==undefined)]);
  const inventionAllowed=new Set(allowedBlueprintIds);if(catalog){try{for(const k of fullSupplyChain(catalog,recipe,components??[]).keys){const id=catalog.recipes.get(k)!.blueprintId;inventionAllowed.add(id);allowedBlueprintIds.add(id);}}catch{}}
  const inventionAssumptions=validateInventionAssumptions(d.inventionAssumptions,catalog,inventionAllowed);
  const blueprintRemoved=d.blueprintRemoved??[];
  if(!Array.isArray(blueprintRemoved)||blueprintRemoved.some(id=>!Number.isSafeInteger(id)||!allowedBlueprintIds.has(id))||new Set(blueprintRemoved).size!==blueprintRemoved.length)throw Error('Invalid removed blueprints');
  if(d.blueprintPrices!==undefined&&(!d.blueprintPrices||typeof d.blueprintPrices!=='object'||Array.isArray(d.blueprintPrices)))throw Error('Invalid blueprint prices');
  const blueprintPrices:Overrides={};for(const id of allowedBlueprintIds)if(Object.hasOwn(d.blueprintPrices??{},id)){parseISK(d.blueprintPrices![id]);blueprintPrices[id]=d.blueprintPrices![id];}
  let additionalBlueprintCost=d.additionalBlueprintCost;
  if(additionalBlueprintCost!==undefined&&additionalBlueprintCost!==null)parseISK(additionalBlueprintCost);
  let legacyCopyRuns=d.legacyCopyRuns;
  if(legacyCopyRuns!==undefined&&(!Number.isSafeInteger(legacyCopyRuns)||legacyCopyRuns<1||legacyCopyRuns>100000))throw Error('Invalid legacy copy size');
  if(d.componentBlueprintCost!==undefined){const previous=parseISK(d.componentBlueprintCost);if(additionalBlueprintCost===undefined)additionalBlueprintCost=exactISK(previous);}
  const removed=[...blueprintRemoved];
  if(d.componentBlueprintCost!==undefined)for(const k of components??[]){const id=catalog?.recipes.get(k)?.blueprintId;if(id!==undefined&&!removed.includes(id))removed.push(id);}
  if(legacy){if(legacy.kind==='bpc'){const old=blueprintPlan(recipe,d.runs,legacy);if(!removed.includes(recipe.blueprintId))removed.push(recipe.blueprintId);legacyCopyRuns=legacy.copyRuns;additionalBlueprintCost=old?.expense==null?null:exactISK(old.expense+(additionalBlueprintCost==null?0n:parseISK(additionalBlueprintCost)));}else if(legacy.source==='provided'){if(!removed.includes(recipe.blueprintId))removed.push(recipe.blueprintId);}else if(legacy.unitPrice!==undefined)blueprintPrices[recipe.blueprintId]=legacy.unitPrice;}

  if(d.piStrategy!==undefined&&d.piStrategy!=='best'&&d.piStrategy!=='easy')throw Error('Invalid PI strategy');
  const piPilotIds=d.piPilotIds;if(piPilotIds!==undefined&&(!Array.isArray(piPilotIds)||piPilotIds.length>120||piPilotIds.some(id=>typeof id!=='string'||!id.trim()||id.length>128)||new Set(piPilotIds).size!==piPilotIds.length))throw Error('Invalid PI pilot selection');
  const purchases=d.purchases===undefined?undefined:validatePurchases(d.purchases);
  const allowed=components?.length&&catalog?componentInputs(catalog,recipe,components):recipe.materials.map(m=>m.id);
  const rawCourier=d.courierIds??[];if(!Array.isArray(rawCourier)||rawCourier.some(id=>!Number.isSafeInteger(id)||id<=0)||new Set(rawCourier).size!==rawCourier.length)throw Error('Invalid courier selection');
  const courierIds=rawCourier.filter(id=>allowed.includes(id));
  const materialExcluded=d.materialExcluded??[];if(!Array.isArray(materialExcluded)||materialExcluded.some(id=>!Number.isSafeInteger(id)||!allowed.includes(id))||new Set(materialExcluded).size!==materialExcluded.length)throw Error('Invalid shopping exclusions');
  const piPurchaseExcluded=d.piPurchaseExcluded??[];if(!Array.isArray(piPurchaseExcluded)||piPurchaseExcluded.some(id=>!Number.isSafeInteger(id)||id<=0||(catalog&&!catalog.names.has(id)))||new Set(piPurchaseExcluded).size!==piPurchaseExcluded.length)throw Error('Invalid PI shopping exclusions');
  const manual:Overrides={};for(const id of allowed)if(Object.hasOwn(d.manual,id)){parseISK(d.manual[id]);manual[id]=d.manual[id];}
  return {runs:d.runs,me:d.me,te:d.te,manual,...(tableReferences===undefined?{}:{tableReferences}),...(d.transport==='manual'&&!courierIds.length?{transport:'manual' as const}:{}),...(courierIds.length?{courierIds}:{}),...(d.salePriceChoice===undefined?{}:{salePriceChoice:d.salePriceChoice}),...(d.saleMarkupPct===undefined?{}:{saleMarkupPct:d.saleMarkupPct}),...(materialExcluded.length?{materialExcluded}:{}),...(piPurchaseExcluded.length?{piPurchaseExcluded}:{}),...(d.recipeKey===undefined?{}:{recipeKey:d.recipeKey}),...(d.salePrice===undefined?{}:{salePrice:d.salePrice}),...(d.installation===undefined?{}:{installation:d.installation}),...(removed.length?{blueprintRemoved:removed}:{}),...(Object.keys(blueprintPrices).length?{blueprintPrices}:{}),...(additionalBlueprintCost===undefined?{}:{additionalBlueprintCost}),...(legacyCopyRuns===undefined?{}:{legacyCopyRuns}),...(components===undefined?{}:{components}),...(purchases===undefined?{}:{purchases}),...(d.piStrategy===undefined?{}:{piStrategy:'best' as const}),...(piPilotIds===undefined?{}:{piPilotIds}),...(Object.keys(inventionAssumptions).length?{inventionAssumptions}:{})};
}
export function requiredBlueprints(d:Draft,root:IndustrialRecipe,c?:CurrentCatalog,graph?:ProductionPlan){
 const components=(d.components??[]).flatMap(k=>{const r=c?.recipes.get(k);return r&&(graph?.status!=='confirmed'||graph.jobs.some(j=>j.blueprintId===r.blueprintId))?[r]:[];});
 return [...new Map([root,...components].map(r=>[r.blueprintId,r])).values()];
}
export function blueprintRequests(project:string,d:Draft,root:IndustrialRecipe,c?:CurrentCatalog,graph?:ProductionPlan):BlueprintRequest[]{return requiredBlueprints(d,root,c,graph).map(r=>({id:project+':'+r.blueprintId,recipe:r,runs:d.runs,me:r.blueprintId===root.blueprintId?d.me:0,te:r.blueprintId===root.blueprintId?d.te:0,intent:{kind:r.activity==='reaction'?'formula':'bpo',source:d.blueprintRemoved?.includes(r.blueprintId)?'provided':'purchase'}}));}
export function buildModel(d:Draft,inventory:Inventory,channel:SaleChannel,context?:{rows:Requirement[];settingsPrices:Overrides;catalog?:CurrentCatalog;profile?:Profile;profiles?:Readonly<Record<string,Profile>>;reservedBlueprints?:ReadonlyMap<number,BlueprintReservation>;componentPlan?:ProductionPlan;finance?:FinanceSettings;industryData?:PublicIndustryData|null;market?:{mode:'demo'|'live';quotes:ReadonlyMap<number,MarketQuote>;buy:Reference;sell:Reference;now:number;allowStale?:boolean}}){
  if(!Number.isInteger(d.te)||d.te<0||d.te>20)throw RangeError('Invalid TE');
  const recipe=recipeFor(d,context?.catalog);const fixture=recipe.id===4247&&recipe.blueprintId===4315&&context?.market?.mode!=='live';
  const market=context?.market;
  const requirementsRows=context?.rows??allocate(demandFor(d,context?.catalog,context?.profile),inventory,'demo');
  const quotes:Overrides=fixture?automatic:market?.mode==='live'?Object.fromEntries(requirementsRows.flatMap(m=>{const p=reference(market.quotes.get(m.id),materialSide(d.tableReferences,m.id,tableSide(d.tableReferences,'materials:'+materialGroup(context?.catalog,m.id),market.buy)),market.now,market.allowStale);return p===undefined?[]:[[m.id,p]];})):{};
  const rows=requirementsRows.map(r=>({...r,price:resolvePrice(r.id,d.manual,context?.settingsPrices??settingsPrices,quotes)}));
  const prices=Object.fromEntries(rows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const units=d.runs*recipe.output;
  const finance=context?.finance??financeDefaults;
  const quote=(side:Reference)=>{const v=market?.mode==='live'?reference(market.quotes.get(recipe.id),side,market.now,market.allowStale):undefined;return v===undefined?null:parseISK(v);};
  const sellAt=(p:bigint)=>saleLedger(BigInt(units)*p,channel,finance.salesTaxBps,finance.salesBrokerBps,parseISK(finance.privateContractFee));
  const hasComponents=Boolean(d.components?.length);
  const calculationTime=market?.now??Date.now();
  const calculatedInstallation=hasComponents?(context?.componentPlan?.status==='confirmed'?estimatedGraphInstallation(context.componentPlan.jobs,[{recipe,profile:context.profile},...(d.components??[]).flatMap(k=>{const r=context.catalog?.recipes.get(k);return r?[{recipe:r,profile:context.profiles?.[k]}]:[];})],context.industryData??null,calculationTime,market?.allowStale):null):estimatedInstallation(recipe,d.runs,context?.profile,context?.industryData??null,calculationTime,d.legacyCopyRuns,market?.allowStale);
  const installation=d.installation!==undefined?parseISK(d.installation):calculatedInstallation?.total??(fixture&&!context?.profile&&!hasComponents?500000n:null);
  const blueprintRows=requiredBlueprints(d,recipe,context?.catalog,context?.componentPlan).filter(r=>!d.blueprintRemoved?.includes(r.blueprintId)).map(r=>{
    const id=r.blueprintId,marketPrice=market?.mode==='live'?reference(market.quotes.get(id),tableSide(d.tableReferences,'blueprints:'+blueprintGroup(context?.catalog,r.activity,r.id),market.buy),market.now,market.allowStale):fixture&&id===4315?'100.00':undefined;
    const price=resolvePrice(id,d.blueprintPrices??{},context?.settingsPrices??{},marketPrice===undefined?{}:{[id]:marketPrice});
    const reservation=context?.reservedBlueprints?.get(id),reserved=reservation?.status==='known'?reservation.reserved:0,remaining=1-reserved;
    return {id,name:r.blueprintName,activity:r.activity,price,reserved,remaining,expense:remaining===0?0n:price.value};
  });
  const blueprint={count:blueprintRows.length,remaining:blueprintRows.reduce((n,r)=>n+r.remaining,0),reserved:blueprintRows.reduce((n,r)=>n+r.reserved,0),expense:blueprintRows.some(r=>r.expense===null)?null:blueprintRows.reduce((n,r)=>n+r.expense!,0n)};
  const expenses=installation===null?[]:[{id:'installation',label:'Installation',amount:installation,paid:false}];
  for(const r of blueprintRows)if(r.expense!=null&&r.expense>0n)expenses.push({id:'blueprint:'+r.id,label:r.name,amount:r.expense,paid:false});
  const componentCost=d.additionalBlueprintCost===null?null:d.additionalBlueprintCost===undefined?0n:parseISK(d.additionalBlueprintCost);
  if(componentCost!==null&&componentCost>0n)expenses.push({id:'additional-blueprints',label:'Additional blueprint costs',amount:componentCost,paid:false});
  const graph=context?.componentPlan;
  const purchases=reconcilePurchases(rows,d.purchases??[],inventory.stationId);
  const procurement=procurementExpenses(rows,prices,finance,d.transport==='manual'&&!d.courierIds?.length);
  const cargoVolumes=context?.catalog?.cargoVolumes??context?.catalog?.volumes??new Map<number,number>();
  const cargo=cargoBreakdown(rows,cargoVolumes);
  const courier=materialCouriers(rows,cargoVolumes,new Map(rows.flatMap(r=>{const p=market?.mode==='live'?reference(market.quotes.get(r.id),'jita-sell',market.now,market.allowStale):undefined;return p===undefined?[]:[[r.id,parseISK(p)] as const];})),d.courierIds??[]);
  if(courier.cost!==null&&courier.cost>0n)expenses.push({id:'courier',label:'Courier',amount:courier.cost,paid:false});
  expenses.push(...purchases.expenses,...procurement.expenses);
  const missing=[...(installation===null?['Installation estimate']:[]),...(blueprint.expense===null?['Blueprint acquisition']:[]),...(componentCost===null?['Additional blueprint costs']:[]),...(!purchases.complete?['Purchase reconciliation']:[]),...(!procurement.complete?['Procurement fees']:[]),...(courier.cost===null?['Courier estimate']:[]),...(hasComponents&&graph?.status!=='confirmed'?['Component production']:[])];
  const costLedger=accountProject(rows,purchases.lots,prices,expenses,null,missing);
  const economicCost=costLedger.costs?.economicCost??null;
  const breakEven=economicCost===null?null:breakEvenPrice(units,economicCost,channel,finance);
  const minimumProfit=economicCost===null?null:breakEvenPrice(units,economicCost+1n,channel,finance);
  const choices:SalePriceChoice[]=['jita-buy','fiko-split','jita-split','jita-sell','break-even','minimum-profit'];
  const markup=d.saleMarkupPct??0;
  const marked=(p:bigint|null)=>p===null?null:(p*BigInt(100+markup)+99n)/100n;
  const saleOptions=choices.map(id=>{const basePrice=id==='break-even'?breakEven:id==='minimum-profit'?minimumProfit:quote(id),price=marked(basePrice);return {id,basePrice,price,profit:price===null||economicCost===null?null:sellAt(price).net-economicCost};});
  const recommendedSale=markup!==0?null:saleOptions.filter(o=>o.id!=='break-even'&&o.id!=='minimum-profit'&&o.price!==null&&o.profit!==null&&o.profit>0n).sort((a,b)=>a.price!<b.price!?-1:a.price!>b.price!?1:0)[0]?.id??null;
  const selectedSale=d.salePriceChoice??market?.sell??'jita-buy';
  const salePrice=d.salePrice!==undefined?parseISK(d.salePrice):d.salePriceChoice?saleOptions.find(o=>o.id===d.salePriceChoice)?.price??null:marked(fixture?100000n:quote(market?.sell??'jita-buy'));
  const sale=salePrice===null?null:sellAt(salePrice);
  const ledger=accountProject(rows,purchases.lots,prices,expenses,sale?.net??null,missing);
  // Base blueprint duration from the pinned legacy recipe: 900 seconds per run.
  // TE only; excludes skills, facility bonuses and queue delays.
  const jobPlan=context?.profile||d.legacyCopyRuns!==undefined?plannedJobs(recipe,d.runs,d.me,d.te,context?.profile,d.legacyCopyRuns):null;
  const durationSeconds=graph?.status==='confirmed'?graph.jobs.reduce((n,j)=>n+j.baseSeconds,0):jobPlan?.seconds??Number((BigInt(recipe.baseSeconds)*BigInt(d.runs)*BigInt(100-(recipe.activity==='reaction'?0:d.te))+99n)/100n);
  const jobSeconds=new Map<number,number>();
  const scheduledJobs:ProductionJob[]=graph?.status==='confirmed'?graph.jobs:hasComponents?[]:blueprintRunChunks(d.runs,context?.profile?.maxRuns||d.runs,d.legacyCopyRuns).map(runs=>{let seconds=jobSeconds.get(runs);if(seconds===undefined){seconds=calculateJob(recipe,runs,recipe.activity==='reaction'?0:d.me,recipe.activity==='reaction'?0:d.te,context?.profile?.efficiency??baseEfficiency).seconds;jobSeconds.set(runs,seconds);}return {productId:recipe.id,blueprintId:recipe.blueprintId,activity:recipe.activity,runs,output:runs*recipe.output,baseSeconds:seconds};});
  return {recipe,blueprint,blueprintRows,graph,scheduledJobs,componentCost,purchases,courier,cargo,breakEven,saleOptions,recommendedSale,selectedSale,rows,units,durationSeconds,jobCount:graph?.status==='confirmed'?graph.jobs.length:jobPlan?.jobs??1,sale,salePrice,installation,calculatedInstallation: d.installation===undefined?calculatedInstallation:null,ledger,copy:hasComponents?(graph?.copy??null):shoppingCopy(rows),complete:rows.filter(r=>r.remaining===0).length};
}

// Presentation-only ledger grouping. No material rows, purchase lists, or reservation state escape.
export type FinancialBreakdownKey='owned'|'recorded'|'materials'|'installation'|'blueprints'|'shipping'|'other';
export type FinancialBreakdown=readonly {key:FinancialBreakdownKey;amount:bigint}[];
function financialBreakdown(lines:ReturnType<typeof buildModel>['ledger']['lines'],pendingOnly:boolean):FinancialBreakdown{
 const totals=new Map<FinancialBreakdownKey,bigint>();for(const line of lines){if(pendingOnly&&(line.paid||line.kind==='owned')||line.amount===0n)continue;
 const key:FinancialBreakdownKey=line.kind==='owned'?'owned':line.kind==='recorded'?'recorded':line.kind==='pending'?'materials':line.key==='expense:installation'?'installation':line.key.startsWith('expense:blueprint:')||line.key==='expense:additional-blueprints'?'blueprints':line.key==='expense:courier'?'shipping':'other';totals.set(key,(totals.get(key)??0n)+line.amount);}
 return (['owned','recorded','materials','installation','blueprints','shipping','other'] as const).flatMap(key=>totals.has(key)?[{key,amount:totals.get(key)!}]:[]);
}
export function financialSummary(model:ReturnType<typeof buildModel>){
 const {cash,costs,totals}=model.ledger,revenue=model.sale?.net??null;
 return {profit:totals?.economicProfit??null,pending:cash?.pending??null,materialsPending:model.rows.some(r=>r.remaining===null||r.remaining>0&&r.price.value===null)?null:model.rows.reduce((sum,r)=>sum+BigInt(r.remaining??0)*(r.price.value??0n),0n),pendingBreakdown:cash?financialBreakdown(model.ledger.lines,true):null,revenue,cost:costs?.economicCost??null,cashCost:cash?.cashCost??null,installation:model.installation,costBreakdown:costs?financialBreakdown(model.ledger.lines,false):null,cashLeft:revenue!==null&&cash?revenue-cash.cashCost:null,spent:cash?.spent??null,afterSale:revenue!==null&&cash?revenue-cash.pending:null,roi:totals?.roiBps??null};
}
export function estimateFromRetainedStock(retained:Inventory,stationId:string,calculate:(assumed:Inventory)=>ReturnType<typeof buildModel>){
 if(retained.status!=='stale'||!stationId||retained.stationId!==stationId)return null;
 // Only this counterfactual calculation assumes the recorded stock is still present.
 const summary=financialSummary(calculate({...retained,status:'confirmed'}));return summary.profit===null?null:summary;
}
