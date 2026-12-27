import {calculateJob,baseEfficiency} from '../industry.ts';
import type {Efficiency} from '../industry.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {BlueprintRecord,IndustryJob,Revision} from '../esi-production-assets.ts';
import {usableBlueprints} from './parallel-schedule.ts';

export const maxWaves=10000;
export type WavePilot={id:string;name:string;capacity:number;slots:number;known:boolean;busyKnown:boolean;efficiency:Efficiency;copies:number[];manual?:true};
export type Wave=Record<string,number[]>;
export type WaveResult={runs:number;jobs:number;seconds:number;assumedCopies:number;estimated:boolean;waves:{runs:number;jobs:number;seconds:number}[]};
export function copyJobLimit(recipe:IndustrialRecipe,manualLimit?:number,copyLimit?:number):number|null{
 const limit=recipe.legacyCopyRuns;
 if(recipe.activity!=='manufacturing'||!limit||!Number.isSafeInteger(limit)||limit<1)return null;
 return Math.min(limit,...[manualLimit,copyLimit].filter((v):v is number=>Number.isSafeInteger(v)&&v!>0));
}
export function connectedWavePilots(characters:readonly {id:string;name:string}[],skills:Readonly<Record<string,SkillSummary>>,jobs:Readonly<Record<string,Revision<IndustryJob[]>>>,blueprints:Readonly<Record<string,Revision<BlueprintRecord[]>>>,recipe:IndustrialRecipe,station:string|undefined,me:number,te:number,efficiency:Efficiency=baseEfficiency):WavePilot[]{
 return [...new Map(characters.map(p=>[p.id,p])).values()].map(p=>{
  const skill=skills[p.id],capacity=skill?.manufacturingSlots??0;
  const active=jobs[p.id]?.data.filter(j=>j.status==='active'||j.status==='paused');
  const busy=active?.filter(j=>j.activityId===1||j.activityId===undefined).length??0;
  const copies=usableBlueprints([p.id],blueprints,jobs,recipe,station,me,te).filter(Number.isFinite);
  return {...p,capacity,slots:Math.max(0,capacity-busy),known:skill?.manufacturingSlots!==undefined,busyKnown:!!active&&!active.some(j=>j.activityId===undefined),efficiency:{...efficiency,...(skill?{industry:skill.industry,advancedIndustry:skill.advancedIndustry,reactions:skill.reactions}:{})},copies};
 });
}
export function waveRuns(waves:readonly Wave[],pilots:readonly WavePilot[]){
 return waves.reduce((sum,w)=>sum+pilots.reduce((n,p)=>n+(w[p.id]??[]).slice(0,p.slots).reduce((a,b)=>a+b,0),0),0);
}
export function autoWaves(recipe:IndustrialRecipe,target:number,limit:number,pilots:readonly WavePilot[],me:number,te:number):Wave[]|null{
 if(!Number.isSafeInteger(target)||target<1||!Number.isSafeInteger(limit)||limit<1)return null;
 const usable=pilots.filter(p=>p.slots>0).sort((a,b)=>calculateJob(recipe,limit,me,te,a.efficiency).seconds-calculateJob(recipe,limit,me,te,b.efficiency).seconds||a.id.localeCompare(b.id));
 const slots=usable.reduce((n,p)=>n+p.slots,0),count=Math.ceil(target/limit);
 if(!slots||count>100000||Math.ceil(count/slots)>maxWaves)return null;
 const waves:Wave[]=[];let left=target;
 // If the real copy pool can cover the target, use its actual remaining runs instead of inventing larger copies.
 const pools=new Map(usable.map(p=>[p.id,p.copies.filter(n=>Number.isSafeInteger(n)&&n>0).sort((a,b)=>b-a)]));
 const owned=[...pools.values()].reduce((sum,a)=>sum+a.reduce((n,v)=>n+v,0),0);
 if(owned>=target){let count=0;while(left>0){if(waves.length>=maxWaves||count>=100000)return null;const wave:Wave={};let changed=false;for(const p of usable){const pool=pools.get(p.id)!,runs:number[]=[];pool.sort((a,b)=>b-a);for(let i=0;i<Math.min(p.slots,pool.length)&&left>0&&pool[i]>0;i++){const n=Math.min(left,limit,pool[i]);runs.push(n);pool[i]-=n;left-=n;count++;changed=true;}if(runs.length)wave[p.id]=runs;}if(!changed)return null;waves.push(wave);}return waves;}
 while(left>0){const wave:Wave={};for(const p of usable){const runs:number[]=[];for(let i=0;i<p.slots&&left>0;i++){const n=Math.min(left,limit);runs.push(n);left-=n;}if(runs.length)wave[p.id]=runs;}waves.push(wave);}
 return waves;
}
/** Sequential waves, parallel slots inside each wave. Physical copies are per character,
 * distinct within a wave, and remaining licensed runs carry forward only after completion.
 * Missing copies are a forecast assumption, never inventory or a purchase. */
export function evaluateWaves(recipe:IndustrialRecipe,waves:readonly Wave[],pilots:readonly WavePilot[],me:number,te:number,limit:number):WaveResult{
 const pool=new Map(pilots.map(p=>[p.id,[...p.copies].filter(n=>Number.isSafeInteger(n)&&n>0)]));
 const cache=new Map<string,number>();let runs=0,jobs=0,seconds=0,assumedCopies=0;
 const results=waves.map(w=>{let waveRuns=0,waveJobs=0,waveSeconds=0;
  for(const p of pilots){
   const values=(w[p.id]??[]).slice(0,p.slots).filter(n=>n>0).sort((a,b)=>b-a),licenses=pool.get(p.id)!;
   const used=new Set<number>();
   for(const n of values){if(!Number.isSafeInteger(n)||n>limit)throw Error('Invalid wave job');
    let best=-1;for(let i=0;i<licenses.length;i++)if(!used.has(i)&&licenses[i]>=n&&(best<0||licenses[i]<licenses[best]))best=i;
    if(best<0)assumedCopies++;else{used.add(best);licenses[best]-=n;}
    const key=p.id+':'+n;let duration=cache.get(key);if(duration===undefined){duration=calculateJob(recipe,n,me,te,p.efficiency).seconds;cache.set(key,duration);}
    waveRuns+=n;waveJobs++;waveSeconds=Math.max(waveSeconds,duration);
   }
  }
  runs+=waveRuns;jobs+=waveJobs;seconds+=waveSeconds;return {runs:waveRuns,jobs:waveJobs,seconds:waveSeconds};
 });
 return {runs,jobs,seconds,assumedCopies,estimated:assumedCopies>0||pilots.some(p=>!p.known||!p.busyKnown||p.manual),waves:results};
}
export type WaveScenario={target:number;jobRuns:number;pilots:WavePilot[];waves:Wave[]};
export function changeWave(s:WaveScenario,w:number,id:string,index:number,mode:'toggle'|'edit',value?:number,limit=s.jobRuns):WaveScenario{
 const p=s.pilots.find(p=>p.id===id);if(!p||w<0||w>=s.waves.length||index<0||index>=p.slots)return s;
 const row=[...(s.waves[w][id]??[])];let left=s.target-waveRuns(s.waves,s.pilots);
 if(mode==='edit'){const old=row[index]??0;row[index]=Math.max(0,Math.min(limit,left+old,Math.floor(value??0)));}
 else if(row[index])row[index]=0;
 else for(let i=0;i<=index&&left>0;i++)if(!row[i]){row[i]=Math.min(s.jobRuns,left);left-=row[i];}
 const waves=s.waves.map((a,i)=>i===w?{...a,[id]:row}:a);return {...s,waves};
}
export function fillWave(s:WaveScenario,index:number):WaveScenario{
 let left=s.target-waveRuns(s.waves,s.pilots);const wave={...s.waves[index]};for(const p of s.pilots){const row=[...(wave[p.id]??[])];for(let i=0;i<p.slots&&left>0;i++)if(!row[i]){row[i]=Math.min(s.jobRuns,left);left-=row[i];}wave[p.id]=row;}
 return {...s,waves:s.waves.map((w,i)=>i===index?wave:w)};
}
