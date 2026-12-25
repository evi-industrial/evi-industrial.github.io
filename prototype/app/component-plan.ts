import {planProduction} from '../production.ts';
import type {JobConfig,ProductionPlan} from '../production.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {IndustrialRecipe,Catalog} from '../catalog.ts';
import type {Inventory,Requirement} from '../engine.ts';
import type {Draft} from './model.ts';
import type {Profile} from './industry-profile.ts';
// Only follow recipes the user has explicitly selected; never auto-expand an arbitrary variant.
export function connectedComponents(c:CurrentCatalog,root:IndustrialRecipe,keys:readonly string[]){
 const selected=new Map<number,{key:string;recipe:IndustrialRecipe}>();
 for(const key of keys){const r=c.recipes.get(key);if(!r||r.id===root.id||selected.has(r.id))throw Error('Duplicate or unavailable component');selected.set(r.id,{key,recipe:r});}
 const reachable=new Set<string>(),visiting=new Set<number>(),visited=new Set<number>();
 const visit=(r:IndustrialRecipe)=>{if(visiting.has(r.id))throw Error('Cyclic component selection');if(visited.has(r.id))return;visiting.add(r.id);for(const m of r.materials){const next=selected.get(m.id);if(next){reachable.add(next.key);visit(next.recipe);}}visiting.delete(r.id);visited.add(r.id);};
 visit(root);return keys.filter(k=>reachable.has(k));
}
export function availableComponents(c:CurrentCatalog,root:IndustrialRecipe,keys:readonly string[]=[]){
 const connected=connectedComponents(c,root,keys),ids=new Set([root,...connected.map(k=>c.recipes.get(k)!)].flatMap(r=>r.materials.map(m=>m.id)));
 return [...c.recipes].filter(([,r])=>ids.has(r.id)&&r.id!==root.id).sort(([,a],[,b])=>a.name.localeCompare(b.name)||a.blueprintId-b.blueprintId);
}
export function validateComponents(c:CurrentCatalog,root:IndustrialRecipe,keys:unknown):string[]{
 if(!Array.isArray(keys)||keys.length>1000||keys.some(k=>typeof k!=='string'))throw Error('Invalid component selection');
 const connected=connectedComponents(c,root,keys);if(connected.length!==keys.length)throw Error('Unreachable component');
 return connected;
}
export function componentInputs(c:CurrentCatalog,root:IndustrialRecipe,keys:readonly string[]){
 return [...new Set([root.id,...root.materials.map(m=>m.id),...keys.flatMap(k=>c.recipes.get(k)?.materials.map(m=>m.id)??[])])];
}
export function marketQuoteIds(c:CurrentCatalog,root:IndustrialRecipe,keys:readonly string[]){return [...new Set([...componentInputs(c,root,keys),root.blueprintId,...keys.flatMap(k=>{const r=c.recipes.get(k);return r?[r.blueprintId]:[];})])];}
export function componentPlan(c:CurrentCatalog,root:IndustrialRecipe,d:Draft,profiles:Readonly<Record<string,Profile>>,inventory:Inventory,stationId:string){
 const keys=validateComponents(c,root,d.components??[]);
 const recipes=new Map<number,IndustrialRecipe>([[root.id,root]]),configs=new Map<number,JobConfig>();
 const profile=profiles[d.recipeKey??'4315:m:4247'];
 configs.set(root.id,{me:d.me,te:d.te,maxRunsPerJob:profile?.maxRuns||d.runs,efficiency:profile?.efficiency,copyRuns:d.legacyCopyRuns});
 for(const key of keys){const r=c.recipes.get(key)!;recipes.set(r.id,r);const p=profiles[key];configs.set(r.id,{me:0,te:0,maxRunsPerJob:p?.maxRuns||100000,efficiency:p?.efficiency});}
 const catalog:Catalog={version:c.release,names:c.names,recipes};
 return planProduction(catalog,root.id,d.runs,new Set([...recipes.keys()].filter(id=>id!==root.id)),configs,inventory,stationId);
}
// A leaf purchase row already contains its owned quantity. Add only owned intermediates
// absent from the leaf rows, never count planned output as physical stock.
export function componentLedgerRows(p:ProductionPlan):Requirement[]{
 const ids=new Set(p.purchases.map(r=>r.id));
 return [...p.purchases,...p.owned.filter(r=>!ids.has(r.id)).map(r=>({...r,available:r.quantity,remaining:0}))];
}
