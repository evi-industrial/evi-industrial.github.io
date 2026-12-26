import type {BlueprintRecord,Revision,IndustryJob} from '../esi-production-assets.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {BlueprintIntent} from './blueprint-plan.ts';
export type BlueprintRequest={id:string;recipe:IndustrialRecipe;runs:number;me:number;te:number;intent?:BlueprintIntent};
export type BlueprintReservation={status:'unknown'|'known';required:number;reserved:number;remaining:number|null;items:number[]};
export function reserveBlueprints(requests:readonly BlueprintRequest[],stationId:string|((r:BlueprintRequest)=>string),blueprints:Revision<BlueprintRecord[]>|undefined,jobs:Revision<IndustryJob[]>|undefined,now:number,allowStale=false):Map<string,BlueprintReservation>{
 const result=new Map<string,BlueprintReservation>(),used=new Set<number>(),seen=new Set<string>();
 // Manual declarations do not identify physical items; avoid crediting a potentially overlapping asset.
 const manuallyDeclared=new Set(requests.filter(r=>r.intent?.source==='provided').map(r=>r.recipe.blueprintId));
 const known=Boolean(blueprints&&jobs&&(allowStale||blueprints.expiresAt>now&&jobs.expiresAt>now));
 const blocked=new Set(jobs?.data.filter(j=>['active','paused','ready'].includes(j.status)).map(j=>j.blueprintId)??[]);
 for(const r of requests){
  if(seen.has(r.id))throw Error('Duplicate project');seen.add(r.id);
  const b=r.intent;if(!b||b.source!=='purchase')continue;
  if(!Number.isSafeInteger(r.runs)||r.runs<1||b.kind==='bpc'&&(!Number.isSafeInteger(b.copyRuns)||b.copyRuns!<1))throw Error('Invalid blueprint demand');
  const required=b.kind==='bpc'?Math.ceil(r.runs/b.copyRuns!):1;
  const location=typeof stationId==='function'?stationId(r):stationId;
  if(!known||!location||manuallyDeclared.has(r.recipe.blueprintId)){result.set(r.id,{status:'unknown',required,reserved:0,remaining:null,items:[]});continue;}
  // Reserve the whole physical record, including a stacked BPO, conservatively.
  // Exact ME/TE and copy capacity preserve the existing planned job boundaries.
  const candidates=blueprints!.data.filter(x=>!blocked.has(x.id)&&!used.has(x.id)&&x.typeId===r.recipe.blueprintId&&String(x.locationId)===location&&x.flag==='Hangar'&&x.me===r.me&&x.te===r.te&&(b.kind==='bpc'?x.quantity===-2&&x.runs===b.copyRuns:x.runs===-1)).sort((a,b)=>a.id-b.id);
  const items=candidates.slice(0,required).map(x=>x.id);for(const id of items)used.add(id);
  result.set(r.id,{status:'known',required,reserved:items.length,remaining:required-items.length,items});
 }
 return result;
}
