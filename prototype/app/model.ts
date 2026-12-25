import {financeDefaults,procurementExpenses} from './finance.ts';
import type {FinanceSettings} from './finance.ts';
import {validatePurchases,reconcilePurchases} from './purchases.ts';
import type {Purchase} from './purchases.ts';
import {componentInputs,validateComponents} from './component-plan.ts';
import type {ProductionPlan} from '../production.ts';
import {blueprintPlan,validateBlueprint} from './blueprint-plan.ts';
import type {BlueprintIntent} from './blueprint-plan.ts';
import {allocate,requirements,saleLedger,shoppingCopy} from '../engine.ts';
import {accountProject} from '../accounting.ts';
import {helium} from '../helium.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import {plannedJobs,estimatedInstallation} from './industry-profile.ts';
import type {Profile} from './industry-profile.ts';
import type {PublicIndustryData} from '../industry-data.ts';
import {reference} from '../market.ts';
import type {MarketQuote,Reference} from '../market.ts';
import {resolvePrice,parseISK} from '../interactions.ts';
import type {Overrides} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
export type Draft={runs:number;me:number;te:number;manual:Overrides;recipeKey?:string;salePrice?:string;installation?:string;blueprint?:BlueprintIntent;components?:string[];componentBlueprintCost?:string;purchases?:Purchase[];piStrategy?:'best'|'easy'};
const fallback:IndustrialRecipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null};
export function recipeFor(d:Draft,c?:CurrentCatalog):IndustrialRecipe{const key=d.recipeKey??defaultRecipeKey;const r=c?.recipes.get(key)??(!c&&key===defaultRecipeKey?fallback:undefined);if(!r)throw Error('Recipe unavailable: '+key);return r;}
export function changeRecipe(d:Draft,key:string,c:CurrentCatalog):Draft{if(d.purchases?.length)throw Error('Keep recorded purchases in their original plan');const r=recipeFor({...d,recipeKey:key},c);return {...d,recipeKey:key,me:r.activity==='reaction'?0:d.me,te:r.activity==='reaction'?0:d.te,manual:{},salePrice:undefined,installation:undefined,blueprint:undefined,components:undefined,componentBlueprintCost:undefined,purchases:undefined,piStrategy:undefined};}
export function demandFor(d:Draft,c?:CurrentCatalog,p?:Profile){const r=recipeFor(d,c);return p||d.blueprint?.kind==='bpc'?plannedJobs(r,d.runs,d.me,d.te,p,d.blueprint?.copyRuns).materials:requirements(r,d.runs,r.activity==='reaction'?0:d.me);}
export const initialDraft:Draft={runs:200,me:10,te:20,manual:{}};
export const initialStock:Inventory={status:'confirmed',stationId:'demo',quantities:{16274:60000,16273:63000}};
export const automatic:Overrides=Object.fromEntries(helium.materials.map(m=>[m.id,'100.00']));
export const settingsPrices:Overrides={16274:'120.00'};
export const storageKey='eim.development.slice.v1';
export function readDraft(storage:Pick<Storage,'getItem'>,catalog?:CurrentCatalog):Draft {
  const raw=storage.getItem(storageKey);if(raw===null)return initialDraft;
  const d=JSON.parse(raw) as Draft;
  if(!Number.isSafeInteger(d.runs)||d.runs<1||d.runs>1000000||!Number.isInteger(d.me)||d.me<0||d.me>10||!Number.isInteger(d.te)||d.te<0||d.te>20||d.te%2!==0||!d.manual||typeof d.manual!=='object'||Array.isArray(d.manual))throw Error('Invalid draft');
  if(d.recipeKey!==undefined&&(typeof d.recipeKey!=='string'||!/^\d+:[mr]:\d+$/.test(d.recipeKey)))throw Error('Invalid recipe key');
  const recipe=recipeFor(d,catalog);if(recipe.activity==='reaction'&&(d.me!==0||d.te!==0))throw Error('Invalid reaction efficiencies');
  if(d.salePrice!==undefined)parseISK(d.salePrice);
  if(d.installation!==undefined)parseISK(d.installation);
  const blueprint=d.blueprint===undefined?undefined:validateBlueprint(d.blueprint,recipe);
  const components=d.components===undefined?undefined:catalog?validateComponents(catalog,recipe,d.components):d.components.length===0?[]:(()=>{throw Error('Component catalog missing');})();
  if(d.componentBlueprintCost!==undefined)parseISK(d.componentBlueprintCost);
  if(d.piStrategy!==undefined&&d.piStrategy!=='best'&&d.piStrategy!=='easy')throw Error('Invalid PI strategy');
  const purchases=d.purchases===undefined?undefined:validatePurchases(d.purchases);
  const allowed=components?.length&&catalog?componentInputs(catalog,recipe,components):recipe.materials.map(m=>m.id);
  const manual:Overrides={};for(const id of allowed)if(Object.hasOwn(d.manual,id)){parseISK(d.manual[id]);manual[id]=d.manual[id];}
  return {runs:d.runs,me:d.me,te:d.te,manual,...(d.recipeKey===undefined?{}:{recipeKey:d.recipeKey}),...(d.salePrice===undefined?{}:{salePrice:d.salePrice}),...(d.installation===undefined?{}:{installation:d.installation}),...(blueprint===undefined?{}:{blueprint}),...(components===undefined?{}:{components}),...(d.componentBlueprintCost===undefined?{}:{componentBlueprintCost:d.componentBlueprintCost}),...(purchases===undefined?{}:{purchases}),...(d.piStrategy===undefined?{}:{piStrategy:d.piStrategy})};
}
export function buildModel(d:Draft,inventory:Inventory,channel:SaleChannel,context?:{rows:Requirement[];settingsPrices:Overrides;catalog?:CurrentCatalog;profile?:Profile;reservedBlueprints?:number;componentPlan?:ProductionPlan;finance?:FinanceSettings;industryData?:PublicIndustryData|null;market?:{mode:'demo'|'live';quotes:ReadonlyMap<number,MarketQuote>;buy:Reference;sell:Reference;now:number}}){
  if(!Number.isInteger(d.te)||d.te<0||d.te>20)throw RangeError('Invalid TE');
  const recipe=recipeFor(d,context?.catalog);const fixture=recipe.id===4247&&recipe.blueprintId===4315&&context?.market?.mode!=='live';
  const market=context?.market;
  const requirementsRows=context?.rows??allocate(demandFor(d,context?.catalog,context?.profile),inventory,'demo');
  const quotes:Overrides=fixture?automatic:market?.mode==='live'?Object.fromEntries(requirementsRows.flatMap(m=>{const p=reference(market.quotes.get(m.id),market.buy,market.now);return p===undefined?[]:[[m.id,p]];})):{};
  const rows=requirementsRows.map(r=>({...r,price:resolvePrice(r.id,d.manual,context?.settingsPrices??settingsPrices,quotes)}));
  const prices=Object.fromEntries(rows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const units=d.runs*recipe.output;
  const saleQuote=market?.mode==='live'?reference(market.quotes.get(recipe.id),market.sell,market.now):undefined;
  const salePrice=d.salePrice!==undefined?parseISK(d.salePrice):fixture?100000n:saleQuote!==undefined?parseISK(saleQuote):null;
  const finance=context?.finance??financeDefaults;
  const sale=salePrice===null?null:saleLedger(BigInt(units)*salePrice,channel,finance.salesTaxBps,finance.salesBrokerBps,parseISK(finance.privateContractFee));
  const hasComponents=Boolean(d.components?.length);
  const calculatedInstallation=hasComponents?null:estimatedInstallation(recipe,d.runs,context?.profile,context?.industryData??null,market?.now??Date.now(),d.blueprint?.copyRuns);
  const installation=d.installation!==undefined?parseISK(d.installation):calculatedInstallation?.total??(fixture&&!context?.profile&&!hasComponents?500000n:null);
  const blueprint=blueprintPlan(recipe,d.runs,d.blueprint,context?.reservedBlueprints??0);
  const expenses=installation===null?[]:[{id:'installation',label:'Installation',amount:installation,paid:false}];
  if(blueprint?.expense!=null&&blueprint.expense>0n)expenses.push({id:'blueprint',label:recipe.blueprintName,amount:blueprint.expense,paid:false});
  const componentCost=hasComponents?(d.componentBlueprintCost===undefined?null:parseISK(d.componentBlueprintCost)):0n;
  if(componentCost!==null&&componentCost>0n)expenses.push({id:'component-blueprints',label:'Component blueprints',amount:componentCost,paid:false});
  const graph=context?.componentPlan;
  const purchases=reconcilePurchases(rows,d.purchases??[],inventory.stationId);
  const procurement=procurementExpenses(rows,prices,finance);
  expenses.push(...purchases.expenses,...procurement.expenses);
  const missing=[...(installation===null?['Installation estimate']:[]),...(blueprint!==null&&blueprint.expense===null?['Blueprint acquisition']:[]),...(componentCost===null?['Component blueprints']:[]),...(!purchases.complete?['Purchase reconciliation']:[]),...(!procurement.complete?['Procurement fees']:[]),...(hasComponents&&graph?.status!=='confirmed'?['Component production']:[])];
  const ledger=accountProject(rows,purchases.lots,prices,expenses,sale?.net??null,missing);
  // Base blueprint duration from the pinned legacy recipe: 900 seconds per run.
  // TE only; excludes skills, facility bonuses and queue delays.
  const jobPlan=context?.profile||d.blueprint?.kind==='bpc'?plannedJobs(recipe,d.runs,d.me,d.te,context?.profile,d.blueprint?.copyRuns):null;
  const durationSeconds=graph?.status==='confirmed'?graph.jobs.reduce((n,j)=>n+j.baseSeconds,0):jobPlan?.seconds??Number((BigInt(recipe.baseSeconds)*BigInt(d.runs)*BigInt(100-(recipe.activity==='reaction'?0:d.te))+99n)/100n);
  return {recipe,blueprint,graph,componentCost,purchases,rows,units,durationSeconds,jobCount:graph?.status==='confirmed'?graph.jobs.length:jobPlan?.jobs??1,sale,salePrice,installation,calculatedInstallation: d.installation===undefined?calculatedInstallation:null,ledger,copy:hasComponents?(graph?.copy??null):shoppingCopy(rows),complete:rows.filter(r=>r.remaining===0).length};
}
