import {planProduction} from '../production.ts';
import type {JobConfig,ProductionPlan} from '../production.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {IndustrialRecipe,Catalog} from '../catalog.ts';
import type {Inventory,Requirement} from '../engine.ts';
import type {Draft} from './model.ts';
import type {Profile} from './industry-profile.ts';
export function availableComponents(c:CurrentCatalog,root:IndustrialRecipe){
 const ids=new Set(root.materials.map(m=>m.id));
 return [...c.recipes].filter(([,r])=>ids.has(r.id)&&r.id!==root.id).sort(([,a],[,b])=>a.name.localeCompare(b.name)||a.blueprintId-b.blueprintId);
}
export function validateComponents(c:CurrentCatalog,root:IndustrialRecipe,keys:unknown):string[]{
 if(!Array.isArray(keys)||keys.length>root.materials.length)throw Error('Invalid component selection');
 const allowed=new Map(availableComponents(c,root)),seen=new Set<number>(),recipes=new Map<number,IndustrialRecipe>([[root.id,root]]);
 for(const key of keys){if(typeof key!=='string')throw Error('Invalid component key');const r=allowed.get(key);if(!r||seen.has(r.id))throw Error('Duplicate or unavailable component');seen.add(r.id);recipes.set(r.id,r);}
 const visiting=new Set<number>(),visited=new Set<number>();
 function visit(id:number){if(visiting.has(id))throw Error('Cyclic component selection');if(visited.has(id))return;visiting.add(id);for(const m of recipes.get(id)?.materials??[])if(recipes.has(m.id))visit(m.id);visiting.delete(id);visited.add(id);}
 visit(root.id);return [...keys];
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
