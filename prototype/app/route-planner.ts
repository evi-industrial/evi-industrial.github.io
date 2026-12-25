import type {CurrentCatalog,InventionRoute} from '../current-catalog.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {Requirement} from '../engine.ts';
import type {ProductionPlan} from '../production.ts';
import {validateComponents} from './component-plan.ts';
import {shoppingCost} from '../pi-optimizer.ts';
import {parseISK} from '../interactions.ts';
export function reactionIndex(c:CurrentCatalog){const index=new Map<number,IndustrialRecipe[]>();for(const r of c.recipes.values())if(r.activity==='reaction'){const list=index.get(r.id)??[];list.push(r);index.set(r.id,list);}return index;}
export type ReactionIndex=ReturnType<typeof reactionIndex>;
export function reactionTier(index:ReactionIndex,id:number){const options=index.get(id);return options?.some(r=>r.materials.some(m=>index.has(m.id)))?'advanced':'basic';}
const safe=(n:number)=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Unsafe route quantity');return n;};
export function reactionForecast(rows:readonly Requirement[],index:ReactionIndex){
 const roots=rows.filter(r=>index.has(r.id));if(roots.some(r=>r.remaining===null))return null;
 const demand=new Map<number,number>();const order:number[]=[],seen=new Set<number>(),visiting=new Set<number>();
 const visit=(id:number)=>{if(visiting.has(id))throw Error('Cyclic reaction graph');if(seen.has(id))return;visiting.add(id);const variants=index.get(id);if(variants?.length===1)for(const m of variants[0].materials)visit(m.id);visiting.delete(id);seen.add(id);order.push(id);};
 for(const r of roots){if(r.remaining){demand.set(r.id,safe((demand.get(r.id)??0)+r.remaining));visit(r.id);}}
 const jobs:{id:number;blueprintId:number;runs:number;needed:number;output:number;tier:'basic'|'advanced'}[]=[],inputs=new Map<number,number>(),ambiguous:number[]=[];
 for(const id of order.reverse()){const q=demand.get(id)??0;if(!q)continue;const variants=index.get(id);if(variants?.length!==1){inputs.set(id,q);if(variants?.length)ambiguous.push(id);continue;}const r=variants[0],runs=Math.ceil(q/r.output);jobs.push({id,blueprintId:r.blueprintId,runs,needed:q,output:safe(runs*r.output),tier:reactionTier(index,id)});for(const m of r.materials)demand.set(m.id,safe((demand.get(m.id)??0)+safe(m.quantity*runs)));}
 return {jobs,inputs,ambiguous};
}
export function inventionTargets(c:CurrentCatalog,root:IndustrialRecipe,runs:number,graph?:ProductionPlan){const demand=new Map<number,number>();if(graph?.status==='confirmed'){for(const j of graph.jobs)if(c.inventions?.has(j.blueprintId))demand.set(j.blueprintId,safe((demand.get(j.blueprintId)??0)+j.runs));}else if(c.inventions?.has(root.blueprintId))demand.set(root.blueprintId,runs);return [...demand].map(([id,runs])=>({id,runs,routes:c.inventions!.get(id)!}));}
export function inventionForecast(r:InventionRoute,runs:number,runsPerCopy:number=r.copies,chance=r.chance){if(!Number.isSafeInteger(runsPerCopy)||runsPerCopy<1||!Number.isFinite(chance)||chance<=0||chance>1)throw Error('Invalid invention assumptions');if(!Number.isSafeInteger(runs)||runs<1)throw Error('Invalid manufacturing runs');const successful=Math.ceil(runs/runsPerCopy),attempts=safe(Math.ceil(successful/chance));return {successful,attempts,materials:r.materials.map(m=>({id:m.id,quantity:safe(m.quantity*attempts)}))};}
export function copyQuantities(c:CurrentCatalog,quantities:ReadonlyMap<number,number>){return [...quantities].filter(([,q])=>q>0).map(([id,q])=>(c.names.get(id)??String(id))+' '+q).join('\n');}

export function reactionSelection(c:CurrentCatalog,root:IndustrialRecipe,existing:readonly string[],forecast:ReturnType<typeof reactionForecast>){
 if(!forecast?.jobs.length)return null;
 const selected=new Set(existing),products=new Set(existing.map(k=>c.recipes.get(k)?.id));
 for(const job of forecast.jobs){if(products.has(job.id))continue;const match=[...c.recipes].find(([,r])=>r.id===job.id&&r.blueprintId===job.blueprintId&&r.activity==='reaction');if(!match)return null;selected.add(match[0]);products.add(job.id);}
 if(selected.size===existing.length)return null;
 try{return validateComponents(c,root,[...selected]);}catch{return null;}
}

// The legacy catalog field "copies" is SDE invention product quantity, i.e. base licensed runs in ONE output BPC, not a multiplier for copies.
export type InventionAssumption={source:number;runs:string;chance:string;sourceCost?:string;attemptCost?:string};
export type InventionAssumptions=Record<number,InventionAssumption>;
export function validateInventionAssumptions(value:unknown,c:CurrentCatalog|undefined,allowed:ReadonlySet<number>):InventionAssumptions{
 if(value===undefined)return {};if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid invention assumptions');
 const out:InventionAssumptions={};for(const [key,raw] of Object.entries(value)){const id=Number(key);if(!Number.isSafeInteger(id)||!allowed.has(id))continue;
  const a=raw as InventionAssumption;if(!a||!c?.inventions?.get(id)?.some(r=>r.source===a.source)||typeof a.runs!=='string'||!/^\d{0,6}$/.test(a.runs)||Number(a.runs)>100000||typeof a.chance!=='string'||!/^\d{0,3}(?:\.\d{0,2})?$/.test(a.chance)||Number(a.chance)>100)throw Error('Invalid invention assumption');
  for(const value of [a.sourceCost,a.attemptCost])if(value!==undefined&&(typeof value!=='string'||!/^\d{0,15}(?:\.\d{0,2})?$/.test(value)))throw Error('Invalid invention cost');
  out[id]={source:a.source,runs:a.runs,chance:a.chance,...(a.sourceCost===undefined?{}:{sourceCost:a.sourceCost}),...(a.attemptCost===undefined?{}:{attemptCost:a.attemptCost})};
 }return out;
}
export function inventionBudget(forecast:ReturnType<typeof inventionForecast>|null,prices:ReadonlyMap<number,bigint>,brokerBps:number,sourceCost?:string,attemptCost?:string){
 const parse=(v:string|undefined)=>{if(!v||!/^\d+(?:\.\d{0,2})?$/.test(v))return null;try{return parseISK(v.endsWith('.')?v.slice(0,-1):v);}catch{return null;}};
 if(!forecast)return {materials:null,source:null,additional:null,total:null};
 const materials=shoppingCost(new Map(forecast.materials.map(m=>[m.id,m.quantity])),prices,brokerBps),s=parse(sourceCost),a=parse(attemptCost);
 const source=s===null?null:s*BigInt(forecast.attempts),additional=a===null?null:a*BigInt(forecast.attempts);
 return {materials,source,additional,total:materials===null||source===null||additional===null?null:materials+source+additional};
}
