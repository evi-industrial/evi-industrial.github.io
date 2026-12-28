import {availablePlanets,evaluatePI,reachablePI,validateSchedule} from './pi.ts';
import type {PIProfile,PIAssignment,PISchedule} from './pi.ts';
import type {PIRecipe} from './acquisition-data.ts';
import {parseISK} from './interactions.ts';
export type PIOptions={deadlineHours:number;logistics?:string};
export const defaultPIOptions:PIOptions={deadlineHours:120};
export function validatePIOptions(v:PIOptions){if(!v||!Number.isSafeInteger(v.deadlineHours)||v.deadlineHours<1||v.deadlineHours>720)throw Error('Invalid PI deadline');if(v.logistics!==undefined)parseISK(v.logistics);return v;}
type CostOptions={brokerBps:number;logistics:bigint|null};
export function shoppingCost(buy:ReadonlyMap<number,number>,prices:ReadonlyMap<number,bigint>,bps:number){let cost=0n;if(!Number.isInteger(bps)||bps<0||bps>10000)throw Error('Invalid PI broker rate');for(const [id,q] of buy){const p=prices.get(id);if(p===undefined)return null;if(p<0n)throw Error('Invalid PI price');const gross=BigInt(q)*p;const fee=(gross*BigInt(bps)+5000n)/10000n;cost+=gross+(bps&&gross>0n?(fee<10000n?10000n:fee):0n);}return cost;}
// Dedicated planets remain reserved throughout the forecast. Independent chains overlap;
// assigned upstream/downstream tasks divide the deadline conservatively before calculating batches.
export function deadlineWindows(assignments:readonly PIAssignment[],recipes:ReadonlyMap<number,PIRecipe>,schedule:PISchedule,deadline:number){
 const ids=new Set(assignments.map(a=>a.id)),edges=new Map<number,number[]>();
 for(const id of ids)edges.set(id,(recipes.get(id)?.inputs??[]).map(m=>m.id).filter(id=>ids.has(id)));
 const up=new Map<number,number>(),down=new Map<number,number>();
 function depth(id:number,reverse:boolean):number{const memo=reverse?down:up;const old=memo.get(id);if(old!==undefined)return old;const linked=reverse?[...ids].filter(x=>edges.get(x)!.includes(id)):edges.get(id)!;const n=1+Math.max(0,...linked.map(x=>depth(x,reverse)));memo.set(id,n);return n;}
 const windows=new Map<number,number>();for(const id of ids){const tier=recipes.get(id)!.tier,cap=tier===1?schedule.extractHours:tier===2?schedule.p2Hours:schedule.p3Hours;windows.set(id,Math.min(cap,Math.floor(deadline/(depth(id,false)+depth(id,true)-1))));}return windows;
}
export function optimizePI(need:ReadonlyMap<number,number>,recipes:ReadonlyMap<number,PIRecipe>,profiles:readonly PIProfile[],schedule:PISchedule,options:PIOptions,prices:ReadonlyMap<number,bigint>,cost:CostOptions,freeIngredients:ReadonlyMap<number,number>=new Map(),baselinePrices:ReadonlyMap<number,bigint>=prices){
 validateSchedule(schedule);validatePIOptions(options);if(cost.logistics!==null&&cost.logistics<0n)throw Error('Invalid PI expenses');const capacity=availablePlanets(profiles),baseline=shoppingCost(need,baselinePrices,cost.brokerBps);
 const actions=reachablePI(need,recipes).filter(id=>{const r=recipes.get(id);return r&&r.tier>=1&&r.tier<=3;}).sort((a,b)=>a-b);
 const missing=reachablePI(need,recipes).filter(id=>!prices.has(id));
 function evaluate(assignments:PIAssignment[]){const windows=deadlineWindows(assignments,recipes,schedule,options.deadlineHours),p=evaluatePI(need,recipes,assignments,schedule,capacity,prices,windows,freeIngredients);
  const purchases=shoppingCost(p.buy,prices,cost.brokerBps),extra=p.jobs.length?cost.logistics:0n;
  const total=purchases===null||extra===null?null:purchases+extra;
  const ranking=purchases===null?null:purchases+(extra??0n);
  const starts=new Map<number,number>();function start(id:number):number{const old=starts.get(id);if(old!==undefined)return old;const dependencies=(recipes.get(id)?.inputs??[]).filter(m=>p.jobs.some(j=>j.id===m.id));const h=Math.max(0,...dependencies.map(m=>start(m.id)+(windows.get(m.id)??0)));starts.set(id,h);return h;}for(const j of p.jobs)start(j.id);
  return {...p,windows,starts,purchases,total,ranking,savings:baseline===null||total===null?null:baseline-total,estimatedAvoidance:baseline===null||purchases===null?null:baseline-purchases};
 }
 type Plan=ReturnType<typeof evaluate>;const base=evaluate([]);let best=base,front:Plan[]=[base];const byCapacity:Plan[]=[base];let evaluated=1;
 const compare=(a:Plan,b:Plan)=>a.ranking===null?b.ranking===null?a.planets-b.planets:1:b.ranking===null?-1:a.ranking<b.ranking?-1:a.ranking>b.ranking?1:a.planets-b.planets;
 const limit=40000;let truncated=false;
 if(baseline!==null)for(let n=1;n<=capacity&&front.length;n++){
  const next:Plan[]=[],seen=new Set<string>();
  outer:for(const p of front)for(const id of actions){const m=new Map(p.assignments.map(a=>[a.id,a.planets]));m.set(id,(m.get(id)??0)+1);const a=[...m].sort((x,y)=>x[0]-y[0]).map(([id,planets])=>({id,planets}));const key=JSON.stringify(a);if(seen.has(key))continue;seen.add(key);if(evaluated>=limit){truncated=true;break outer;}evaluated++;
   const candidate=evaluate(a);if(candidate.ranking===null||!candidate.jobs.some(j=>j.id===id))continue;next.push(candidate);if(compare(candidate,best)<0)best=candidate;
  }
  next.sort(compare);front=next.slice(0,16);if(front[0])byCapacity.push(front[0]);if(truncated)break;
 }
 // Use the fewest planets retaining at least 90% of the best positive savings.
 const gain=baseline===null||best.ranking===null?0n:baseline-best.ranking;
 const easy=byCapacity.find(p=>baseline!==null&&p.ranking!==null&&(baseline-p.ranking)*10n>=gain*9n)??best;
 return {baseline,best,easy,capacity,missing,evaluated,truncated,deadline:options.deadlineHours,feesKnown:cost.logistics!==null};
}
export function assignPilots(profiles:readonly PIProfile[],jobs:readonly {id:number;planets:number}[],recipes?:ReadonlyMap<number,PIRecipe>){
 availablePlanets(profiles);const free=profiles.map(p=>({...p,left:p.maxPlanets-p.committed})),out:{pilot:string;id:number;planets:number}[]=[];
 // Scan proficiency helps locate resources; it is not a production-rate multiplier.
 // Prefer verified scan skills, then maximum colony capacity. For factories consume the reverse order.
 const extractionRank=(a:typeof free[number],b:typeof free[number])=>(b.scanSkill??-1)-(a.scanSkill??-1)||b.maxPlanets-a.maxPlanets||a.name.localeCompare(b.name);
 const extraction=recipes?[...jobs.filter(j=>recipes.get(j.id)?.tier===1),...jobs.filter(j=>recipes.get(j.id)?.tier!==1)]:jobs;
 for(const j of extraction){let remaining=j.planets;const extracting=recipes?.get(j.id)?.tier===1;const ranked=recipes?[...free].sort((a,b)=>extracting?extractionRank(a,b):extractionRank(b,a)):free;for(const p of ranked){const n=Math.min(p.left,remaining);if(n>0){out.push({pilot:p.name,id:j.id,planets:n});p.left-=n;remaining-=n;}}if(remaining)throw Error('PI assignment exceeds capacity');}return out;
}

// Split a reconciled plan into project coverage, internal ingredients and actual purchases.
// Allocate produced output to direct project demand first; purchased remainder supplies both uses.
export function describePI(need:ReadonlyMap<number,number>,recipes:ReadonlyMap<number,PIRecipe>,jobs:readonly {id:number;cycles:number;output:number;used:number}[],buy:ReadonlyMap<number,number>,stockUsed:ReadonlyMap<number,number>=new Map()){
 const inputs=new Map<number,number>(),produced=new Map(jobs.map(j=>[j.id,j]));
 for(const j of jobs){const r=recipes.get(j.id);if(!r)throw Error('Unknown PI recipe');if(r.tier>1)for(const m of r.inputs)inputs.set(m.id,(inputs.get(m.id)??0)+m.quantity*j.cycles);}
 const ids=new Set([...need.keys(),...inputs.keys(),...produced.keys(),...buy.keys(),...stockUsed.keys()]);
 return [...ids].map(id=>{const required=need.get(id)??0,ingredient=inputs.get(id)??0,job=produced.get(id),output=job?.output??0,used=job?.used??0,purchased=buy.get(id)??0,ownedForFactory=stockUsed.get(id)??0;
  if(required+ingredient!==used+purchased+ownedForFactory||output<used||ownedForFactory>ingredient)throw Error('PI material balance mismatch');
  const forProject=Math.min(required,used),forFactory=used-forProject;
  return {id,required,ingredient,output,forProject,forFactory,buyForProject:required-forProject,buyForFactory:ingredient-forFactory-ownedForFactory,ownedForFactory,surplus:output-used};
 });
}
