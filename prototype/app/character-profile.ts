import type {CurrentCatalog} from '../current-catalog.ts';
import type {DemoSettings} from './workspace.ts';
import type {StationCandidate} from '../esi-stations.ts';
import {automaticFacility,isDontSleep} from './setup.ts';
import type {SkillSummary} from '../esi-character.ts';
import type {Profile} from './industry-profile.ts';
import {emptyProfile} from './industry-profile.ts';
import type {PIProfile} from '../pi.ts';
export function effectiveIndustryProfiles(manual:Readonly<Record<string,Profile>>,keys:readonly string[],pilot:SkillSummary|undefined,systemId:number|undefined,stationId?:string){
 const result={...manual};
 for(const [key,p] of Object.entries(result))if(p.preset?.stationId&&stationId!==undefined&&p.preset.stationId!==stationId)delete result[key];
 if(!pilot&&systemId===undefined)return result;
 for(const key of new Set(keys)){
  const p=result[key];
  // Explicit applied profile retains its skill levels and effective modifiers.
  result[key]={...(p??emptyProfile),systemId:p?.systemId||(systemId===undefined?'':String(systemId)),efficiency:{...(p?.efficiency??emptyProfile.efficiency),...((!p||p.preset)&&pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}};
 }
 return result;
}
export function effectivePIProfiles(manual:readonly PIProfile[],characters:readonly {id:string;name:string}[],skills:Readonly<Record<string,SkillSummary>>,committed:Readonly<Record<string,number>>,colonyCounts:Readonly<Record<string,number>>={}){
 const automatic:PIProfile[]=[];
 for(const c of characters){const skill=skills[c.id];if(!skill)continue;
  const maxPlanets=1+skill.interplanetaryConsolidation,used=committed[c.id]??(colonyCounts[c.id]===undefined?undefined:0);
  // Forecast can reassign existing colonies; only explicit reservations for other projects reduce planning capacity.
  if(used===undefined||!Number.isSafeInteger(used)||used<0||used>maxPlanets)continue;
  const actual=colonyCounts[c.id];if(actual!==undefined&&(!Number.isSafeInteger(actual)||actual<0||actual>maxPlanets))continue;
  automatic.push({id:'esi:'+c.id,name:c.name,maxPlanets,committed:used,...(skill.planetology!==undefined&&skill.advancedPlanetology!==undefined?{scanSkill:skill.planetology+skill.advancedPlanetology}:{})});
 }
 const names=new Set(characters.map(c=>c.name.trim().toLowerCase()));
 return [...manual.filter(p=>!names.has(p.name.trim().toLowerCase())),...automatic];
}

export type IndustrialActivity='manufacturing'|'reaction';
export function stationForActivity(s:DemoSettings,a:IndustrialActivity){return a==='reaction'?s.reactionStation??s.activityProfiles?.reaction?.preset?.stationId:s.productionStation??s.activityProfiles?.manufacturing?.preset?.stationId;}
export function sharedActivityProfile(s:DemoSettings,a:IndustrialActivity,c:CurrentCatalog):Profile|undefined{
 const explicit=s.activityProfiles?.[a];if(explicit)return explicit;
 const entries=Object.entries(s.industryProfiles??{}).filter(([k,p])=>c.recipes.get(k)?.activity===a&&(!stationForActivity(s,a)||!p.preset?.stationId||p.preset.stationId===stationForActivity(s,a)));
 if(!entries.length||entries.some(([,p])=>JSON.stringify(p)!==JSON.stringify(entries[0][1])))return undefined;
 const p=structuredClone(entries[0][1]);if((p.efficiency.materialReductions[1]??0)>0||(p.efficiency.timeReductions[1]??0)>0)p.rigGroups=[...new Set(entries.flatMap(([k])=>{const r=c.recipes.get(k);const g=r&&c.groups?.get(r.id);return g?[g]:[];}))];return p;
}
export function activityProfileForRecipe(p:Profile,r:{id:number;activity:IndustrialActivity},c:CurrentCatalog,pilot?:SkillSummary):Profile{
 const g=c.groups?.get(r.id),rigAllowed=p.rigAssumed===true||(p.rigGroups===undefined?!p.preset:!!g&&p.rigGroups.includes(g));
 return {...p,efficiency:{...p.efficiency,...(pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{}),...(!rigAllowed?{materialReductions:[p.efficiency.materialReductions[0]??0,0],timeReductions:[p.efficiency.timeReductions[0]??0,0]}:{})}};
}
export function resolveActivityProfiles(s:DemoSettings,c:CurrentCatalog,keys:readonly string[],pilot:SkillSummary|undefined,stations:readonly StationCandidate[],security:Readonly<Record<number,number>>){
 const result:Record<string,Profile>={};
 const shared={manufacturing:sharedActivityProfile(s,'manufacturing',c),reaction:sharedActivityProfile(s,'reaction',c)};
 for(const key of new Set(keys)){const r=c.recipes.get(key);if(!r)continue;const a=r.activity,stationId=stationForActivity(s,a),station=stations.find(x=>x.id===stationId);
 const p=shared[a]??s.industryProfiles?.[key];const knownDefault=a==='manufacturing'&&isDontSleep(station)&&!s.activityProfiles?.manufacturing&&(!p||!!p.preset&&p.preset.materialRig===0&&p.preset.timeRig===0);if(knownDefault){const auto=automaticFacility(r,station,undefined,pilot,p);if(auto){result[key]=auto;continue;}}if(p&&(!stationId||!p.preset?.stationId||p.preset.stationId===stationId)){result[key]=shared[a]?activityProfileForRecipe(p,r,c,pilot):{...p,efficiency:{...p.efficiency,...(p.preset&&pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}};continue;}
 const auto=automaticFacility(r,station,station?.systemId==null?undefined:security[station.systemId],pilot);if(auto){result[key]=auto;continue;}
 if(pilot||station?.systemId)result[key]={...emptyProfile,systemId:station?.systemId?String(station.systemId):'',efficiency:{...emptyProfile.efficiency,...(pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}};
 }
 return result;
}
