import {calculateJob,baseEfficiency} from '../industry.ts';
import type {Efficiency} from '../industry.ts';
import {blueprintRunChunks} from './blueprint-plan.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {BlueprintRecord,IndustryJob,Revision} from '../esi-production-assets.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {ProductionJob} from '../production.ts';
export type Capacity={manufacturing:number;reaction:number;known:boolean;busyKnown:boolean};
export function industryCapacity(ids:readonly string[],skills:Readonly<Record<string,SkillSummary>>,jobs:Readonly<Record<string,Revision<IndustryJob[]>>>):Capacity{
 let manufacturing=0,reaction=0,known=ids.length>0,busyKnown=ids.length>0;
 for(const id of new Set(ids)){const s=skills[id];if(!s||s.manufacturingSlots===undefined||s.reactionSlots===undefined){known=false;continue;}const list=jobs[id]?.data.filter(j=>j.status==='active'||j.status==='paused');if(!list)busyKnown=false;const unknown=list?.filter(j=>j.activityId===undefined).length??0;if(unknown)busyKnown=false;manufacturing+=Math.max(0,s.manufacturingSlots-(list?.filter(j=>j.activityId===1).length??0)-unknown);reaction+=Math.max(0,s.reactionSlots-(list?.filter(j=>j.activityId===9||j.activityId===11).length??0)-unknown);}
 return {manufacturing,reaction,known,busyKnown};
}
export function usableBlueprints(ids:readonly string[],records:Readonly<Record<string,Revision<BlueprintRecord[]>>>,jobs:Readonly<Record<string,Revision<IndustryJob[]>>>,recipe:IndustrialRecipe,station:string|undefined,me:number,te:number){
 if(!station)return [];
 const seen=new Set<number>(),out:number[]=[];
 for(const id of new Set(ids)){const list=records[id]?.data,busy=jobs[id]?.data;if(!list||!busy)continue;const blocked=new Set(busy.filter(j=>['active','paused','ready'].includes(j.status)).map(j=>j.blueprintId));
 for(const b of list){if(seen.has(b.id)||blocked.has(b.id)||b.typeId!==recipe.blueprintId||String(b.locationId)!==station||b.flag!=='Hangar'||b.me!==me||b.te!==te)continue;seen.add(b.id);if(b.runs===-1)for(let n=0;n<Math.min(100,b.quantity>0?b.quantity:1);n++)out.push(Infinity);else if(b.runs>0)out.push(b.runs);}}
 return out.sort((a,b)=>b-a);
}
/** Auto-split only when known matching physical plans can support every proposed batch. */
export function automaticJobLimit(runs:number,slots:number,licenses:readonly number[]):number|undefined{

 if(slots<1||!licenses.length||runs<2)return undefined;
 const finite=licenses.filter(n=>Number.isSafeInteger(n)&&n>0);
 if(finite.length===licenses.length&&finite.every(n=>n===finite[0])&&finite.reduce((a,b)=>a+b,0)>=runs&&finite[0]<runs)return finite[0];
 if(slots<2||licenses.length<2)return undefined;
 const target=Math.min(slots,licenses.length,runs);
 const options=new Set<number>([Math.ceil(runs/target),...licenses.filter(n=>Number.isSafeInteger(n)&&n>0&&n<runs)]);
 for(let n=target;n<=Math.min(licenses.length,runs);n++)options.add(Math.ceil(runs/n));
 for(const cap of [...options].filter(n=>n<runs&&n<=Math.ceil(runs/target)).sort((a,b)=>b-a)){
  if(licenses.filter(n=>n>=cap).length<2)continue;
  const full=Math.floor(runs/cap),last=runs%cap;
  const bins=licenses.map(n=>({n,chunks:n===Infinity?full:Math.floor(n/cap)}));
  const possible=bins.reduce((n,b)=>Math.min(full,n+b.chunks),0);
  if(possible<full)continue;
  // If the final remainder cannot fit after full jobs, do not assume a new copy.
  if(last&& !bins.some(b=>b.n===Infinity||b.n%cap>=last||b.chunks>0&&bins.reduce((n,x)=>n+x.chunks,0)>full))continue;
  return cap;
 }
 return undefined;
}
/** Conservative dependency-aware estimate. All inputs/materials assumed available; per activity lanes
 * and reusable BPOs/formulas / finite BPC runs are distinct resources. Product groups are topological. */
export function parallelDuration(jobs:readonly ProductionJob[],recipes:ReadonlyMap<number,IndustrialRecipe>,capacity:Capacity,licenses:ReadonlyMap<number,readonly number[]>){
 if(!jobs.length||!capacity.known)return null;
 const groups=new Map<number,ProductionJob[]>();for(const job of jobs){const a=groups.get(job.productId)??[];a.push(job);groups.set(job.productId,a);}
 const lanes={manufacturing:Array(Math.max(0,capacity.manufacturing)).fill(0) as number[],reaction:Array(Math.max(0,capacity.reaction)).fill(0) as number[]};
 const end=new Map<number,number>(),visiting=new Set<number>();let assumed=false;
 const finish=(id:number):number=>{if(end.has(id))return end.get(id)!;if(visiting.has(id))return Infinity;visiting.add(id);const group=groups.get(id)!,r=recipes.get(id);if(!r)return Infinity;
 const start=Math.max(0,...r.materials.filter(m=>groups.has(m.id)).map(m=>finish(m.id)));const activity=lanes[r.activity];if(!activity.length)return Infinity;
 let bp=(licenses.get(r.blueprintId)??[]).map(runs=>({runs,at:0}));if(!bp.length){bp=[{runs:Infinity,at:0}];assumed=true;}
 let completed=start;
 for(const j of [...group].sort((a,b)=>b.baseSeconds-a.baseSeconds)){let li=0;for(let i=1;i<activity.length;i++)if(activity[i]<activity[li])li=i;let bi=-1;for(let i=0;i<bp.length;i++)if(bp[i].runs>=j.runs&&(bi<0||bp[i].at<bp[bi].at))bi=i;
 if(bi<0){assumed=true;bp.push({runs:Infinity,at:completed});bi=bp.length-1;}
 const stop=Math.max(start,activity[li],bp[bi].at)+j.baseSeconds;activity[li]=stop;bp[bi].at=stop;bp[bi].runs-=j.runs;completed=Math.max(completed,stop);}
 visiting.delete(id);end.set(id,completed);return completed;};
 const seconds=Math.max(...[...groups.keys()].map(finish));return Number.isFinite(seconds)?{seconds,assumed:assumed||!capacity.busyKnown,jobs:jobs.length}:null;
}

type ForecastConfig={me:number;te:number;efficiency?:Efficiency;limit?:number;copyRuns?:number};
/** A separate planning scenario. Extra copies are assumed, not counted as owned or charged.
 * Keep the actual schedule when already backed by matching parallel licenses. */
export function plannedCopyForecast(jobs:readonly ProductionJob[],recipes:ReadonlyMap<number,IndustrialRecipe>,capacity:Capacity,licenses:ReadonlyMap<number,readonly number[]>,config:ReadonlyMap<number,ForecastConfig>){
 if(!capacity.known||capacity.manufacturing<2||!jobs.length)return null;
 const groups=new Map<number,ProductionJob[]>();for(const j of jobs){const list=groups.get(j.productId)??[];list.push(j);groups.set(j.productId,list);}
 const projected:ProductionJob[]=[],plans=new Map(licenses);let assumedCopies=0;
 for(const [id,group] of groups){const r=recipes.get(id),c=config.get(id),max=r?.legacyCopyRuns;if(!r||!c||r.activity!=='manufacturing'||!max||!Number.isSafeInteger(max)||max<1){projected.push(...group);continue;}
 const total=group.reduce((n,j)=>n+j.runs,0),owned=[...(licenses.get(r.blueprintId)??[])];
 // Physical licenses only: consume each finite run capacity, with at least two parallel items.
 const remaining=[...owned];const covered=group.slice().sort((a,b)=>b.runs-a.runs).every(j=>{const i=remaining.findIndex(n=>n>=j.runs);if(i<0)return false;remaining[i]-=j.runs;return true;});
 if((owned.length>1&&group.length>1&&covered)||total<=max){projected.push(...group);continue;}
 const copyRuns=Math.min(max,c.copyRuns??max),limit=Math.min(copyRuns,c.limit||copyRuns);
 if(limit<1||Math.ceil(total/limit)>100000)return null;
 const chunks=blueprintRunChunks(total,limit,copyRuns);
 if(chunks.length<2){projected.push(...group);continue;}
 const count=Math.ceil(total/copyRuns);if(count>100000)return null;
 // A balanced set of full-size BPCs, last copy may retain unused runs.
 plans.set(r.blueprintId,Array(count).fill(copyRuns));assumedCopies+=count;
 for(const runs of chunks){const j=calculateJob(r,runs,c.me,c.te,c.efficiency??baseEfficiency);projected.push({productId:id,blueprintId:r.blueprintId,activity:r.activity,runs,output:j.units,baseSeconds:j.seconds});}
 }
 if(!assumedCopies)return null;
 const result=parallelDuration(projected,recipes,capacity,plans);
 return result?{...result,assumed:true,assumedCopies}:null;
}
