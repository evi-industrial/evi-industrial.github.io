import type {FacilityPreset} from './facility-preset.ts';
import {blueprintRunChunks} from './blueprint-plan.ts';
import {calculateJob,baseEfficiency,installationLedger} from '../industry.ts';
import type {Efficiency,InstallationRates} from '../industry.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {PublicIndustryData} from '../industry-data.ts';
import type {Material} from '../engine.ts';
export type Profile={systemId:string;maxRuns:number;efficiency:Efficiency;rates:InstallationRates;preset?:FacilityPreset;rigGroups?:string[];rigAssumed?:boolean};
export const emptyProfile:Profile={systemId:'',maxRuns:0,efficiency:baseEfficiency,rates:{systemIndex:null,facilityTax:null,scc:null,alphaTax:null,additionalTax:null,costReductions:[]}};
const integer=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateProfile(value:unknown):Profile{
 if(!value||typeof value!=='object')throw Error('Invalid profile');const p=value as Profile;
 if(typeof p.systemId!=='string'||(p.systemId!==''&&(!/^[1-9]\d*$/.test(p.systemId)||!integer(Number(p.systemId),1,Number.MAX_SAFE_INTEGER)))||!integer(p.maxRuns,0,100000)||!p.efficiency||!p.rates)throw Error('Invalid profile');
 const reductions=(a:unknown)=>Array.isArray(a)&&a.length<=20&&a.every(n=>integer(n,0,1000000));
 const e=p.efficiency,r=p.rates;
 if(!reductions(e.materialReductions)||!reductions(e.timeReductions)||!reductions(e.otherSkillTimeReductions)||![e.industry,e.advancedIndustry,e.reactions].every(n=>integer(n,0,5))||!reductions(r.costReductions)||![r.systemIndex,r.facilityTax,r.scc,r.alphaTax,r.additionalTax].every(n=>n===null||integer(n,0,1000000)))throw Error('Invalid profile rates');
 if(p.preset){const q=p.preset;if(!['NPC','Raitaru','Azbel','Sotiyo','Athanor','Tatara','Astrahus','Fortizar','Keepstar'].includes(q.hull)||!['high','low','null'].includes(q.space)||![0,1,2].includes(q.materialRig)||![0,1,2].includes(q.timeRig)||!['omega','alpha','unknown'].includes(q.clone)||typeof q.taxEstimated!=='boolean'||q.automatic!==undefined&&typeof q.automatic!=='boolean'||q.stationId!==undefined&&!/^\d+$/.test(q.stationId))throw Error('Invalid preset');}
 if(p.rigAssumed!==undefined&&typeof p.rigAssumed!=='boolean')throw Error('Invalid rig assumption');
 if(p.rigGroups!==undefined&&(!Array.isArray(p.rigGroups)||p.rigGroups.some(g=>typeof g!=='string'||!g.trim()||g.length>200)||new Set(p.rigGroups).size!==p.rigGroups.length))throw Error('Invalid rig groups');
 return structuredClone(p);
}
export function plannedJobs(recipe:IndustrialRecipe,runs:number,me:number,te:number,p?:Profile,copyRuns?:number){
 const limit=p?.maxRuns||runs;const materials=new Map<number,Material>();let seconds=0,jobs=0,units=0;
 for(const n of blueprintRunChunks(runs,limit,copyRuns)){jobs++;const j=calculateJob(recipe,n,me,te,p?.efficiency??baseEfficiency);seconds+=j.seconds;units+=j.units;for(const m of j.materials){const q=(materials.get(m.id)?.quantity??0)+m.quantity;if(!Number.isSafeInteger(q))throw Error('Unsafe requirement');materials.set(m.id,{...m,quantity:q});}}
 if(!Number.isSafeInteger(seconds)||!Number.isSafeInteger(units))throw Error('Unsafe plan duration');
 return {materials:[...materials.values()],seconds,jobs,units};
}
export function estimatedInstallation(recipe:IndustrialRecipe,runs:number,p:Profile|undefined,data:PublicIndustryData|null,now:number,copyRuns?:number,allowStale=false){
 if(!p||!data||(!allowStale&&data.expiresAt<=now))return null;
 const systemIndex=p.rates.systemIndex??data.systems.get(Number(p.systemId))?.get(recipe.activity)??null;
 // Calculate the estimate per job, including fee rounding. Manual job cap is not proof of blueprint ownership.
 let total=0n;const lines=new Map<string,bigint>();
 for(const n of blueprintRunChunks(runs,p.maxRuns||runs,copyRuns)){const cost=installationLedger(recipe,n,data.adjusted,{...p.rates,systemIndex});if(cost.total===null)return null;total+=cost.total;for(const l of cost.lines)lines.set(l.id,(lines.get(l.id)??0n)+l.amount);}
 return {total,lines:[...lines].map(([id,amount])=>({id,amount})),systemIndex};
}

// Use the exact jobs already calculated by the production graph, without splitting them again.
export function estimatedGraphInstallation(jobs:readonly {productId:number;blueprintId:number;runs:number}[],recipes:readonly {recipe:IndustrialRecipe;profile?:Profile}[],data:PublicIndustryData|null,now:number,allowStale=false){
 if(!data||(!allowStale&&data.expiresAt<=now)||!jobs.length)return null;
 let total=0n;const lines=new Map<string,bigint>(),indices=new Set<number>();
 for(const job of jobs){const found=recipes.find(x=>x.recipe.id===job.productId&&x.recipe.blueprintId===job.blueprintId);if(!found?.profile)return null;
  const {recipe,profile:p}=found,systemIndex=p.rates.systemIndex??data.systems.get(Number(p.systemId))?.get(recipe.activity)??null;
  const cost=installationLedger(recipe,job.runs,data.adjusted,{...p.rates,systemIndex});if(cost.total===null||systemIndex===null)return null;
  total+=cost.total;indices.add(systemIndex);for(const l of cost.lines)lines.set(l.id,(lines.get(l.id)??0n)+l.amount);
 }
 return {total,lines:[...lines].map(([id,amount])=>({id,amount})),systemIndex:indices.size===1?[...indices][0]:null};
}
