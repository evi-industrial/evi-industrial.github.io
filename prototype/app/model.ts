import {allocate,requirements,saleLedger,shoppingCopy} from '../engine.ts';
import {accountProject} from '../accounting.ts';
import {helium} from '../helium.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import {resolvePrice,parseISK} from '../interactions.ts';
import type {Overrides} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
export type Draft={runs:number;me:number;te:number;manual:Overrides;recipeKey?:string;salePrice?:string};
const fallback:IndustrialRecipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null};
export function recipeFor(d:Draft,c?:CurrentCatalog):IndustrialRecipe{const key=d.recipeKey??defaultRecipeKey;const r=c?.recipes.get(key)??(!c&&key===defaultRecipeKey?fallback:undefined);if(!r)throw Error('Recipe unavailable: '+key);return r;}
export function changeRecipe(d:Draft,key:string,c:CurrentCatalog):Draft{const r=recipeFor({...d,recipeKey:key},c);return {...d,recipeKey:key,me:r.activity==='reaction'?0:d.me,te:r.activity==='reaction'?0:d.te,manual:{},salePrice:undefined};}
export function demandFor(d:Draft,c?:CurrentCatalog){const r=recipeFor(d,c);return requirements(r,d.runs,r.activity==='reaction'?0:d.me);}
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
  const manual:Overrides={};for(const m of recipe.materials)if(Object.hasOwn(d.manual,m.id)){parseISK(d.manual[m.id]);manual[m.id]=d.manual[m.id];}
  return {runs:d.runs,me:d.me,te:d.te,manual,...(d.recipeKey===undefined?{}:{recipeKey:d.recipeKey}),...(d.salePrice===undefined?{}:{salePrice:d.salePrice})};
}
export function buildModel(d:Draft,inventory:Inventory,channel:SaleChannel,context?:{rows:Requirement[];settingsPrices:Overrides;catalog?:CurrentCatalog}){
  if(!Number.isInteger(d.te)||d.te<0||d.te>20)throw RangeError('Invalid TE');
  const recipe=recipeFor(d,context?.catalog);const fixture=recipe.id===4247&&recipe.blueprintId===4315;
  const rows=(context?.rows??allocate(demandFor(d,context?.catalog),inventory,'demo')).map(r=>({...r,price:resolvePrice(r.id,d.manual,context?.settingsPrices??settingsPrices,fixture?automatic:{})}));
  const prices=Object.fromEntries(rows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const units=d.runs*recipe.output;
  const salePrice=d.salePrice===undefined?(fixture?100000n:null):parseISK(d.salePrice);
  const sale=salePrice===null?null:saleLedger(BigInt(units)*salePrice,channel,337,150,1000000n);
  // Installation is still a fixture, only for the original demonstration product.
  const ledger=accountProject(rows,[],prices,fixture?[{id:'installation',label:'Installation',amount:500000n,paid:false}]:[],fixture?sale?.net??null:null);
  // Base blueprint duration from the pinned legacy recipe: 900 seconds per run.
  // TE only; excludes skills, facility bonuses and queue delays.
  const durationSeconds=Number((BigInt(recipe.baseSeconds)*BigInt(d.runs)*BigInt(100-(recipe.activity==='reaction'?0:d.te))+99n)/100n);
  return {recipe,rows,units,durationSeconds,sale,salePrice,ledger,copy:shoppingCopy(rows),complete:rows.filter(r=>r.remaining===0).length};
}
