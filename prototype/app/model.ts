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
export type Draft={runs:number;me:number;te:number;manual:Overrides;recipeKey?:string;salePrice?:string;installation?:string;blueprint?:BlueprintIntent};
const fallback:IndustrialRecipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null};
export function recipeFor(d:Draft,c?:CurrentCatalog):IndustrialRecipe{const key=d.recipeKey??defaultRecipeKey;const r=c?.recipes.get(key)??(!c&&key===defaultRecipeKey?fallback:undefined);if(!r)throw Error('Recipe unavailable: '+key);return r;}
export function changeRecipe(d:Draft,key:string,c:CurrentCatalog):Draft{const r=recipeFor({...d,recipeKey:key},c);return {...d,recipeKey:key,me:r.activity==='reaction'?0:d.me,te:r.activity==='reaction'?0:d.te,manual:{},salePrice:undefined,installation:undefined,blueprint:undefined};}
export function demandFor(d:Draft,c?:CurrentCatalog,p?:Profile){const r=recipeFor(d,c);return p||d.blueprint?.kind==='bpc'?plannedJobs(r,d.runs,d.me,d.te,p,d.blueprint?.copyRuns).materials:requirements(r,d.runs,r.activity==='reaction'?0:d.me);}
export const initialDraft:Draft={runs:200,me:10,te:20,manual:{}};
export const initialStock:Inventory={status:'confirmed',stationId:'demo',quantities:{16274:60000,16273:63000}};
export const automatic:Overrides=Object.fromEntries(helium.materials.map(m=>[m.id,'100.00']));
export const settingsPrices:Overrides={16274:'120.00'};
export const storageKey='eim.development.slice.v1';
export function readDraft(storage:Pick<Storage,'getItem'>,catalog?:CurrentCatalog):Draft {
  const raw=storage.getItem(storageKey);if(raw===null)return initialDraft;
  const d=JSON.parse(raw) as Draft;
  if(!Number.isSafeInteger(d.runs)||d.runs<1||d.runs>100000||!Number.isInteger(d.me)||d.me<0||d.me>10||!Number.isInteger(d.te)||d.te<0||d.te>20||d.te%2!==0||!d.manual||typeof d.manual!=='object'||Array.isArray(d.manual))throw Error('Invalid draft');
  if(d.recipeKey!==undefined&&(typeof d.recipeKey!=='string'||!/^\d+:[mr]:\d+$/.test(d.recipeKey)))throw Error('Invalid recipe key');
  const recipe=recipeFor(d,catalog);if(recipe.activity==='reaction'&&(d.me!==0||d.te!==0))throw Error('Invalid reaction efficiencies');
  if(d.salePrice!==undefined)parseISK(d.salePrice);
  if(d.installation!==undefined)parseISK(d.installation);
  const blueprint=d.blueprint===undefined?undefined:validateBlueprint(d.blueprint,recipe);
  const manual:Overrides={};for(const m of recipe.materials)if(Object.hasOwn(d.manual,m.id)){parseISK(d.manual[m.id]);manual[m.id]=d.manual[m.id];}
  return {runs:d.runs,me:d.me,te:d.te,manual,...(d.recipeKey===undefined?{}:{recipeKey:d.recipeKey}),...(d.salePrice===undefined?{}:{salePrice:d.salePrice}),...(d.installation===undefined?{}:{installation:d.installation}),...(blueprint===undefined?{}:{blueprint})};
}
export function buildModel(d:Draft,inventory:Inventory,channel:SaleChannel,context?:{rows:Requirement[];settingsPrices:Overrides;catalog?:CurrentCatalog;profile?:Profile;industryData?:PublicIndustryData|null;market?:{mode:'demo'|'live';quotes:ReadonlyMap<number,MarketQuote>;buy:Reference;sell:Reference;now:number}}){
  if(!Number.isInteger(d.te)||d.te<0||d.te>20)throw RangeError('Invalid TE');
  const recipe=recipeFor(d,context?.catalog);const fixture=recipe.id===4247&&recipe.blueprintId===4315&&context?.market?.mode!=='live';
  const market=context?.market;
  const quotes:Overrides=fixture?automatic:market?.mode==='live'?Object.fromEntries(recipe.materials.flatMap(m=>{const p=reference(market.quotes.get(m.id),market.buy,market.now);return p===undefined?[]:[[m.id,p]];})):{};
  const rows=(context?.rows??allocate(demandFor(d,context?.catalog,context?.profile),inventory,'demo')).map(r=>({...r,price:resolvePrice(r.id,d.manual,context?.settingsPrices??settingsPrices,quotes)}));
  const prices=Object.fromEntries(rows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const units=d.runs*recipe.output;
  const saleQuote=market?.mode==='live'?reference(market.quotes.get(recipe.id),market.sell,market.now):undefined;
  const salePrice=d.salePrice!==undefined?parseISK(d.salePrice):fixture?100000n:saleQuote!==undefined?parseISK(saleQuote):null;
  const sale=salePrice===null?null:saleLedger(BigInt(units)*salePrice,channel,337,150,1000000n);
  const calculatedInstallation=estimatedInstallation(recipe,d.runs,context?.profile,context?.industryData??null,market?.now??Date.now(),d.blueprint?.copyRuns);
  const installation=d.installation!==undefined?parseISK(d.installation):calculatedInstallation?.total??(fixture&&!context?.profile?500000n:null);
  const blueprint=blueprintPlan(recipe,d.runs,d.blueprint);
  const expenses=installation===null?[]:[{id:'installation',label:'Installation',amount:installation,paid:false}];
  if(blueprint?.expense!=null&&blueprint.expense>0n)expenses.push({id:'blueprint',label:recipe.blueprintName,amount:blueprint.expense,paid:false});
  const ledger=accountProject(rows,[],prices,expenses,installation===null||(blueprint!==null&&blueprint.expense===null)?null:sale?.net??null);
  // Base blueprint duration from the pinned legacy recipe: 900 seconds per run.
  // TE only; excludes skills, facility bonuses and queue delays.
  const jobPlan=context?.profile||d.blueprint?.kind==='bpc'?plannedJobs(recipe,d.runs,d.me,d.te,context?.profile,d.blueprint?.copyRuns):null;
  const durationSeconds=jobPlan?.seconds??Number((BigInt(recipe.baseSeconds)*BigInt(d.runs)*BigInt(100-(recipe.activity==='reaction'?0:d.te))+99n)/100n);
  return {recipe,blueprint,rows,units,durationSeconds,jobCount:jobPlan?.jobs??1,sale,salePrice,installation,calculatedInstallation: d.installation===undefined?calculatedInstallation:null,ledger,copy:shoppingCopy(rows),complete:rows.filter(r=>r.remaining===0).length};
}
