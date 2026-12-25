import {previewLegacy} from '../settings.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {SavedPlan,Workspace} from './workspace.ts';
export function prepareLegacyImport(storage:Pick<Storage,'getItem'>,catalog:CurrentCatalog,existing:readonly SavedPlan[],now:number){
 const preview=previewLegacy(storage),issues=[...preview.issues],plans:SavedPlan[]=[];
 const sourceIds=new Set(existing.map(p=>p.legacySourceId).filter(Boolean)),ids=new Set(existing.map(p=>p.id));
 for(const p of preview.plans){
  if(sourceIds.has(p.id))continue;
  const variants=[...catalog.recipes].filter(([,r])=>r.id===p.productId);
  if(variants.length!==1){issues.push('Recipe identity requires review: '+p.name);continue;}
  const [recipeKey,r]=variants[0];
  if(p.runs>100000||p.te%2||!p.name.trim()||p.name.trim().length>100||(r.activity==='reaction'&&(p.me!==0||p.te!==0))){issues.push('Blueprint settings require review: '+p.name);continue;}
  const id='legacy:'+p.id;
  if(ids.has(id)){issues.push('Plan ID conflict: '+p.name);continue;}
  ids.add(id);sourceIds.add(p.id);
  plans.push({id,name:p.name.trim(),draft:{recipeKey,runs:p.runs,me:p.me,te:p.te,manual:{}},active:false,updatedAt:now,legacySourceId:p.id,needsReview:true});
 }
 return {plans,issues,settings:preview.settings};
}
export function importLegacyPlans(w:Workspace,prepared:readonly SavedPlan[]):Workspace{
 const ids=new Set(w.plans.map(p=>p.id)),sources=new Set(w.plans.map(p=>p.legacySourceId).filter(Boolean));const add:SavedPlan[]=[];
 for(const p of prepared){if(!p.legacySourceId||!p.needsReview||p.active)throw Error('Invalid legacy import');if(ids.has(p.id)||sources.has(p.legacySourceId))continue;ids.add(p.id);sources.add(p.legacySourceId);add.push(structuredClone(p));}
 return {...w,plans:[...w.plans,...add]};
}
