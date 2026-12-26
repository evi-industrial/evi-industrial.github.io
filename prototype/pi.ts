import type {PIRecipe} from './acquisition-data.ts';
import type {Requirement} from './engine.ts';
export type PIProfile={id:string;name:string;maxPlanets:number;committed:number;scanSkill?:number};
export type PIAssignment={id:number;planets:number};
export type PISchedule={extractHours:number;p2Hours:number;p3Hours:number;rawPerHour:number;basicFactories:number;p2Factories:number;p3Factories:number};
export const defaultPISchedule:PISchedule={extractHours:96,p2Hours:72,p3Hours:48,rawPerHour:48000,basicFactories:8,p2Factories:12,p3Factories:25};
const int=(n:number,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const safe=(n:number)=>{if(!int(n))throw Error('Unsafe PI quantity');return n;};
const add=(m:Map<number,number>,id:number,q:number)=>{if(q)m.set(id,safe((m.get(id)??0)+q));};
export function availablePlanets(profiles:readonly PIProfile[]):number{
 const ids=new Set<string>(),names=new Set<string>();let slots=0;
 for(const p of profiles){if(!p.id||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||names.has(p.name.trim().toLowerCase())||!int(p.maxPlanets,1,6)||!int(p.committed,0,p.maxPlanets))throw Error('Invalid PI character capacity');ids.add(p.id);names.add(p.name.trim().toLowerCase());slots+=p.maxPlanets-p.committed;}
 if(slots>120)throw Error('PI capacity exceeds preview limit');return slots;
}
export function validateSchedule(s:PISchedule){if(![s.extractHours,s.p2Hours,s.p3Hours].every(n=>int(n,0,720))||!int(s.rawPerHour,0,10000000)||![s.basicFactories,s.p2Factories,s.p3Factories].every(n=>int(n,1,40)))throw Error('Invalid PI schedule');return s;}
export function piDemand(rows:readonly Requirement[],recipes:ReadonlyMap<number,PIRecipe>){
 const need=new Map<number,number>();for(const r of rows){if(!recipes.has(r.id))continue;if(r.remaining===null)return null;add(need,r.id,safe(r.remaining));}return need;
}
export function reachablePI(need:ReadonlyMap<number,number>,recipes:ReadonlyMap<number,PIRecipe>){
 const seen=new Set<number>();const visit=(id:number)=>{if(seen.has(id))return;seen.add(id);const r=recipes.get(id);if(r&&r.tier>=2&&r.tier<=3)for(const m of r.inputs)visit(m.id);};for(const id of need.keys())visit(id);return [...seen];
}
export function evaluatePI(need:ReadonlyMap<number,number>,recipes:ReadonlyMap<number,PIRecipe>,assignments:readonly PIAssignment[],schedule:PISchedule,capacity:number,prices:ReadonlyMap<number,bigint>,windows?:ReadonlyMap<number,number>,freeIngredients:ReadonlyMap<number,number>=new Map()){
 validateSchedule(schedule);if(!int(capacity,0,120))throw Error('Invalid PI capacity');
 const assigned=new Map<number,number>();let planets=0;
 for(const a of assignments){const r=recipes.get(a.id);if(!r||r.tier<1||r.tier>3||!int(a.planets,1,120)||assigned.has(a.id))throw Error('Invalid PI assignment');assigned.set(a.id,a.planets);planets+=a.planets;}
 if(planets>capacity)throw Error('PI capacity exceeded');
 const demand=new Map<number,number>();for(const [id,q] of need)add(demand,id,safe(q));const buy=new Map<number,number>(),stockUsed=new Map<number,number>(),jobs:{id:number;planets:number;cycles:number;used:number;output:number;hours:number}[]=[];
 for(const tier of [4,3,2,1,0]){
  for(const [id,quantity] of [...demand]){
   const r=recipes.get(id);if((r?.tier??0)!==tier)continue;demand.delete(id);
   const fromStock=Math.min(Math.max(0,quantity-(need.get(id)??0)),safe(freeIngredients.get(id)??0));add(stockUsed,id,fromStock);const q=quantity-fromStock;if(!q)continue;
   const n=assigned.get(id)??0;
   if(!r||!n||tier===4){add(buy,id,q);continue;}
   const hours=windows?.get(id)??(tier===1?schedule.extractHours:tier===2?schedule.p2Hours:schedule.p3Hours);if(!int(hours,0,720))throw Error('Invalid PI hours');
   const factories=tier===1?schedule.basicFactories:tier===2?schedule.p2Factories:schedule.p3Factories;
   let limit=safe(n*factories*Math.floor(hours*3600/r.seconds));
   if(tier===1){if(r.inputs.length!==1)throw Error('Unexpected P1 schematic');limit=Math.min(limit,safe(n*Math.floor(schedule.rawPerHour*hours/r.inputs[0].quantity)));}
   const cycles=Math.min(Math.ceil(q/r.output.quantity),limit),output=safe(cycles*r.output.quantity),used=Math.min(q,output);
   add(buy,id,q-used);
   if(cycles){if(tier!==1)for(const m of r.inputs)add(demand,m.id,safe(m.quantity*cycles));jobs.push({id,planets:n,cycles,used,output,hours:Math.ceil(cycles/(n*factories))*r.seconds/3600});}
  }
 }
 const cost=(m:ReadonlyMap<number,number>)=>{let total=0n;for(const [id,q] of m){const p=prices.get(id);if(p===undefined)return null;if(p<0n)throw Error('Invalid PI price');total+=BigInt(q)*p;}return total;};
 const baseline=cost(need),purchase=cost(buy);
 return {planets,assignments:[...assignments],buy,stockUsed,jobs,baseline,purchase,grossAvoided:baseline===null||purchase===null?null:baseline-purchase,windowHours:schedule.extractHours+schedule.p2Hours+schedule.p3Hours};
}
// Bounded beam search: gross purchase avoidance only; not a guarantee of optimality or net profit.
export function recommendPI(need:ReadonlyMap<number,number>,recipes:ReadonlyMap<number,PIRecipe>,capacity:number,schedule:PISchedule,prices:ReadonlyMap<number,bigint>){
 const baseline=evaluatePI(need,recipes,[],schedule,capacity,prices);
 const reachable=reachablePI(need,recipes);
 const missing=reachable.filter(id=>!prices.has(id));
 if(missing.length||capacity===0)return {best:baseline,missing,estimated:false};
 const actions=reachable.filter(id=>{const t=recipes.get(id)?.tier??0;return t>=1&&t<=3;});
 type Plan=ReturnType<typeof evaluatePI>;let best:Plan=baseline,front:Plan[]=[baseline];
 const cmp=(a:Plan,b:Plan)=>a.purchase!<b.purchase!?-1:a.purchase!>b.purchase!?1:a.planets-b.planets;
 for(let i=0;i<capacity&&front.length;i++){
  const next:Plan[]=[],seen=new Set<string>();
  for(const plan of front)for(const id of actions){
   const m=new Map(plan.assignments.map(a=>[a.id,a.planets]));m.set(id,(m.get(id)??0)+1);const assignments=[...m].sort((a,b)=>a[0]-b[0]).map(([id,planets])=>({id,planets}));const key=JSON.stringify(assignments);
   if(seen.has(key))continue;seen.add(key);const p=evaluatePI(need,recipes,assignments,schedule,capacity,prices);
   if(!p.jobs.some(j=>j.id===id&&j.planets===m.get(id)))continue;
   next.push(p);if(cmp(p,best)<0)best=p;
  }
  next.sort(cmp);front=next.slice(0,8);
 }
 return {best,missing,estimated:true};
}
