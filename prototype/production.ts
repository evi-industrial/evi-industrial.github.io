import {shoppingCopy} from './engine.ts';
import type {Inventory,Requirement} from './engine.ts';
import {calculateJob,baseEfficiency} from './industry.ts';
import type {Efficiency} from './industry.ts';
import {blueprintRunChunks} from './app/blueprint-plan.ts';
import type {Catalog,IndustrialRecipe} from './catalog.ts';
export type JobConfig={me:number;te:number;maxRunsPerJob:number;efficiency?:Efficiency;copyRuns?:number};
export type ProductionJob={productId:number;blueprintId:number;activity:IndustrialRecipe['activity'];runs:number;output:number;baseSeconds:number};
export type ProductionPlan={status:'confirmed'|'unknown';jobs:ProductionJob[];purchases:Requirement[];owned:{id:number;name:string;quantity:number}[];surplus:{id:number;name:string;quantity:number}[];copy:string|null};
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
function multiply(a:number,b:number){const n=a*b;if(!Number.isSafeInteger(n)||n<0)throw RangeError('Unsafe production quantity');return n;}
function add(a:number,b:number){const n=a+b;if(!Number.isSafeInteger(n)||n<0)throw RangeError('Unsafe production quantity');return n;}
// Expand only explicitly selected component recipes. Every job must have known ME/TE and a job-run limit.
// Legacy bpc is a hint, not proof of an actual available blueprint/copy. This engine does not reserve blueprints.
// Supports explicit effective modifiers. No installation cost, invention or parallel scheduling in this stage.
export function planProduction(catalog:Catalog,rootId:number,runs:number,buildIds:ReadonlySet<number>,configs:ReadonlyMap<number,JobConfig>,inventory:Inventory,stationId:string):ProductionPlan{
 if(!positive(rootId)||!positive(runs)||!catalog.recipes.has(rootId)||!stationId)throw Error('Invalid production request');
 const order:number[]=[],visiting=new Set<number>(),visited=new Set<number>();
 const builds=(id:number)=>id===rootId||buildIds.has(id);
 const visit=(id:number)=>{
  if(visiting.has(id))throw Error('Cyclic recipe graph');
  if(visited.has(id))return;
  visiting.add(id);
  if(builds(id)){const r=catalog.recipes.get(id);if(!r)throw Error('Missing selected recipe '+id);for(const m of r.materials)visit(m.id);}
  visiting.delete(id);visited.add(id);order.push(id);
 };
 visit(rootId);order.reverse();
 if(inventory.status!=='confirmed'||inventory.stationId!==stationId)return {status:'unknown',jobs:[],purchases:[],owned:[],surplus:[],copy:null};
 const demand=new Map<number,number>(),jobs:ProductionJob[]=[],purchases:Requirement[]=[],owned:ProductionPlan['owned']=[],surplus:ProductionPlan['surplus']=[];
 demand.set(rootId,multiply(runs,catalog.recipes.get(rootId)!.output));
 for(const id of order){
  const quantity=demand.get(id)??0;if(!quantity)continue;
  const name=catalog.names.get(id);if(!name)throw Error('Missing item name');
  const stock=id===rootId?0:inventory.quantities[id]??0;
  if(!Number.isSafeInteger(stock)||stock<0)throw Error('Invalid inventory');
  const available=Math.min(stock,quantity),remaining=quantity-available;
  if(available)owned.push({id,name,quantity:available});
  if(!builds(id)){purchases.push({id,name,quantity,available,remaining});continue;}
  if(!remaining)continue;
  const r=catalog.recipes.get(id)!,config=configs.get(id);
  if(!config||!Number.isInteger(config.me)||config.me<0||config.me>10||!Number.isInteger(config.te)||config.te<0||config.te>20||!positive(config.maxRunsPerJob))throw Error('Missing or invalid job configuration '+id);
  if(r.activity==='reaction'&&(config.me!==0||config.te!==0))throw Error('Reaction formulas do not use blueprint ME/TE');
  const totalRuns=Math.ceil(remaining/r.output),output=multiply(totalRuns,r.output);
  if(output>remaining)surplus.push({id,name,quantity:output-remaining});
  // Explicit job split respects copy boundaries and effective modifiers.
  const chunks=blueprintRunChunks(totalRuns,config.maxRunsPerJob,config.copyRuns);if(jobs.length+chunks.length>100000)throw Error('Too many jobs');
  const calculations=new Map<number,ReturnType<typeof calculateJob>>();
  for(const n of chunks){
   let calculated=calculations.get(n);if(!calculated){calculated=calculateJob(r,n,config.me,config.te,config.efficiency??baseEfficiency);calculations.set(n,calculated);}
   jobs.push({productId:id,blueprintId:r.blueprintId,activity:r.activity,runs:n,output:calculated.units,baseSeconds:calculated.seconds});
   for(const m of calculated.materials)demand.set(m.id,add(demand.get(m.id)??0,m.quantity));
  }
 }
 return {status:'confirmed',jobs:jobs.reverse(),purchases,owned,surplus,copy:shoppingCopy(purchases)};
}
