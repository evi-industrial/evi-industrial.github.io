import type {StationCandidate} from '../esi-stations.ts';
import type {Profile} from './industry-profile.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {SkillSummary} from '../esi-character.ts';
import {emptyProfile} from './industry-profile.ts';
import {facilityPreset,hullFor,spaceFor} from './facility-preset.ts';
export function preferredStation(stations:readonly StationCandidate[],pilot?:string,docked?:string,inventory?:string|null){
 const known=stations.filter(s=>s.name&&s.systemId!==null);
 if(docked&&known.some(s=>s.id===docked))return docked;
 if(inventory&&known.some(s=>s.id===inventory&&(!pilot||s.characterIds.includes(pilot))))return inventory;
 const own=known.filter(s=>!pilot||s.characterIds.includes(pilot));
 return own.length===1?own[0].id:known.length===1?known[0].id:undefined;
}
// User-provided manufacturing station screenshot (2026-12-25); exact name and system scope.
export function isDontSleep(station:StationCandidate|undefined){return !!station&&station.kind==='structure'&&station.systemId===30001159&&station.name?.toLowerCase().replace(/[’‘]/g,"'").trim()==="hy-rwo - i don't sleep i just dream"&&(station.typeId===undefined||hullFor(station.typeId,station.kind)==='Sotiyo');}
// Other stations retain conservative estimates without unconfirmed rig discounts.
export function automaticFacility(recipe:IndustrialRecipe,station:StationCandidate|undefined,security:number|undefined,pilot:SkillSummary|undefined,manual?:Profile):Profile|undefined{
 if(!station?.systemId)return undefined;
 const known=recipe.activity==='manufacturing'&&isDontSleep(station);
 if(known){const clone=manual?.preset?.clone??'unknown';return {...facilityPreset({...emptyProfile,maxRuns:manual?.maxRuns??0,efficiency:{...emptyProfile.efficiency,...(pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}},'manufacturing',String(station.systemId),{hull:'Sotiyo',space:'null',materialRig:1,timeRig:1,clone,taxEstimated:false,stationId:station.id,automatic:true},10000),rigAssumed:true};}
 if(security===undefined)return undefined;
 const hull=hullFor(station.typeId,station.kind);if(!hull)return undefined;
 if(recipe.activity==='reaction'&&hull==='Tatara'&&spaceFor(security)==='null'&&!manual){return {...facilityPreset({...emptyProfile,efficiency:{...emptyProfile.efficiency,...(pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}},'reaction',String(station.systemId),{hull,space:'null',materialRig:1,timeRig:1,clone:'unknown',taxEstimated:true,stationId:station.id,automatic:true},10000),rigAssumed:true};}
 const shared=manual?.preset?.stationId===station.id?manual:undefined;
 try{return facilityPreset({...emptyProfile,efficiency:{...emptyProfile.efficiency,...(pilot?{industry:pilot.industry,advancedIndustry:pilot.advancedIndustry,reactions:pilot.reactions}:{})}},recipe.activity,String(station.systemId),{hull,space:spaceFor(security),materialRig:0,timeRig:0,clone:shared?.preset?.clone??'unknown',taxEstimated:hull!=='NPC'&&(shared?.rates.facilityTax==null||shared.preset?.taxEstimated===true),stationId:station.id,automatic:true},hull==='NPC'?null:shared?.rates.facilityTax??10000);}catch{return undefined;}
}
