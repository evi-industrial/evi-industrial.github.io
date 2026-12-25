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
  const maxPlanets=1+skill.interplanetaryConsolidation,used=committed[c.id]??colonyCounts[c.id];
  // Capacity is not availability. Require explicit allocation before counting it.
  if(used===undefined||!Number.isSafeInteger(used)||used<0||used>maxPlanets)continue;
  const actual=colonyCounts[c.id];if(actual!==undefined&&(!Number.isSafeInteger(actual)||actual<0||actual>maxPlanets))continue;
  automatic.push({id:'esi:'+c.id,name:c.name,maxPlanets,committed:Math.max(used,actual??0)});
 }
 const names=new Set(characters.map(c=>c.name.trim().toLowerCase()));
 return [...manual.filter(p=>!names.has(p.name.trim().toLowerCase())),...automatic];
}
