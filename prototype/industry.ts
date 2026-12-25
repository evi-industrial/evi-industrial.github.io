import type {IndustrialRecipe} from './catalog.ts';
import type {Material} from './engine.ts';
// All reductions/rates in parts per million (1% = 10,000). Money in ISK cents.
const P=1000000n;
const valid=(n:number,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function rate(n:number){if(!valid(n,0,1000000))throw RangeError('Invalid rate');return BigInt(n);}
function level(n:number){if(!valid(n,0,5))throw RangeError('Invalid skill level');return n;}
function ceil(n:bigint,d:bigint){return (n+d-1n)/d;}
function round(n:bigint,d:bigint){return (n+d/2n)/d;}
function safe(n:bigint){const v=Number(n);if(!valid(v))throw RangeError('Unsafe quantity');return v;}
export type Efficiency={materialReductions:number[];timeReductions:number[];industry:number;advancedIndustry:number;reactions:number;otherSkillTimeReductions:number[]};
export const baseEfficiency:Efficiency={materialReductions:[],timeReductions:[],industry:0,advancedIndustry:0,reactions:0,otherSkillTimeReductions:[]};
function factor(reductions:readonly number[]){let n=1n,d=1n;for(const r of reductions){n*=P-rate(r);d*=P;}return {n,d};}
export function calculateJob(recipe:IndustrialRecipe,runs:number,me:number,te:number,eff:Efficiency){
 if(!valid(runs,1)||!valid(me,0,10)||!valid(te,0,20)||te%2)throw RangeError('Invalid job');
 if(recipe.activity==='reaction'&&(me||te))throw Error('Reactions have no blueprint efficiencies');
 const mf=factor([me*10000,...eff.materialReductions]);
 const skill=recipe.activity==='manufacturing'?[level(eff.industry)*40000,level(eff.advancedIndustry)*30000,...eff.otherSkillTimeReductions]:[level(eff.reactions)*40000];
 const tf=factor([te*10000,...eff.timeReductions,...skill]);
 const materials:Material[]=recipe.materials.map(m=>{
  if(!valid(m.quantity,1))throw Error('Invalid material');
  const exact=BigInt(m.quantity)*BigInt(runs)*mf.n;
  // EVE material rounding: round to hundredths before ceiling, minimum one per run.
  const hundredths=round(exact*100n,mf.d);
  return {...m,quantity:Math.max(runs,safe(ceil(hundredths,100n)))};
 });
 const seconds=safe(ceil(BigInt(recipe.baseSeconds)*BigInt(runs)*tf.n,tf.d));
 return {materials,seconds,units:safe(BigInt(runs)*BigInt(recipe.output))};
}
export type InstallationRates={systemIndex:number|null;facilityTax:number|null;scc:number|null;alphaTax:number|null;additionalTax:number|null;costReductions:number[]};
export function installationLedger(recipe:IndustrialRecipe,runs:number,adjusted:ReadonlyMap<number,bigint>,rates:InstallationRates){
 if(!valid(runs,1))throw Error('Invalid runs');
 const missing:string[]=[];let eiv=0n;
 for(const m of recipe.materials){const price=adjusted.get(m.id);if(price===undefined){missing.push('adjusted:'+m.id);continue;}if(price<0n)throw Error('Invalid adjusted price');eiv+=BigInt(m.quantity)*BigInt(runs)*price;}
 for(const key of ['systemIndex','facilityTax','scc','alphaTax','additionalTax'] as const)if(rates[key]===null)missing.push(key);else rate(rates[key]!);
 const f=factor(rates.costReductions);
 if(missing.length)return {status:'unknown' as const,missing,eiv:null,lines:[],total:null};
 // Structure cost modifiers apply to system-index component only. Other charges use base EIV.
 const lines=[{id:'system',amount:round(eiv*rate(rates.systemIndex!)*f.n,P*f.d)},{id:'facility',amount:round(eiv*rate(rates.facilityTax!),P)},{id:'scc',amount:round(eiv*rate(rates.scc!),P)},{id:'alpha',amount:round(eiv*rate(rates.alphaTax!),P)},{id:'additional',amount:round(eiv*rate(rates.additionalTax!),P)}];
 return {status:'estimate' as const,missing,eiv,lines,total:lines.reduce((n,l)=>n+l.amount,0n)};
}
export type BlueprintAsset={id:string;blueprintId:number;kind:'bpo'|'bpc'|'formula';remainingRuns:number|null;me:number;te:number;available:boolean;stationId:string};
export function splitBlueprintJobs(recipe:IndustrialRecipe,runs:number,assets:readonly BlueprintAsset[],stationId:string,maxRunsPerJob:number){
 if(!valid(runs,1)||!valid(maxRunsPerJob,1)||!stationId)throw Error('Invalid job split');
 const seen=new Set<string>();const jobs:{assetId:string;runs:number;me:number;te:number}[]=[];let left=runs;
 for(const a of assets){
  if(!a.id||seen.has(a.id))throw Error('Duplicate blueprint asset');seen.add(a.id);
  if(!['bpo','bpc','formula'].includes(a.kind)||!valid(a.me,0,10)||!valid(a.te,0,20)||a.te%2||(a.kind==='bpc'?!valid(a.remainingRuns??-1):a.remainingRuns!==null))throw Error('Invalid blueprint asset');
  if(a.kind==='formula'&&(a.me||a.te))throw Error('Invalid formula efficiency');
  if(!a.available||a.blueprintId!==recipe.blueprintId||a.stationId!==stationId||(recipe.activity==='reaction')!==(a.kind==='formula'))continue;
  let capacity=a.kind==='bpc'?Math.min(left,a.remainingRuns!):left;
  while(capacity>0){if(jobs.length>=100000)throw Error('Too many jobs');const n=Math.min(capacity,maxRunsPerJob);jobs.push({assetId:a.id,runs:n,me:a.me,te:a.te});capacity-=n;left-=n;}
 }
 return {jobs,uncoveredRuns:left,ready:left===0};
}
