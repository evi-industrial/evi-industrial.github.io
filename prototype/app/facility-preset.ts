import type {Profile} from './industry-profile.ts';
import type {IndustrialRecipe} from '../catalog.ts';
export const hulls=['NPC','Raitaru','Azbel','Sotiyo','Athanor','Tatara','Astrahus','Fortizar','Keepstar'] as const;
export type Hull=typeof hulls[number];
export type Space='high'|'low'|'null';
export type Rig=0|1|2;
export type FacilityPreset={hull:Hull;space:Space;materialRig:Rig;timeRig:Rig;clone:'omega'|'alpha'|'unknown';taxEstimated:boolean;stationId?:string};
export function hullFor(typeId:number|undefined,kind:string):Hull|undefined{if(kind==='station')return 'NPC';return ({35825:'Raitaru',35826:'Azbel',35827:'Sotiyo',35835:'Athanor',35836:'Tatara',35832:'Astrahus',35833:'Fortizar',35834:'Keepstar'} as Record<number,Hull>)[typeId??0];}
export function spaceFor(security:number):Space{return security>=0.45?'high':security>=0.05?'low':'null';}
export function facilityPreset(base:Profile,activity:IndustrialRecipe['activity'],systemId:string,p:FacilityPreset,facilityTax:number|null):Profile{
 if(facilityTax!==null&&(!Number.isSafeInteger(facilityTax)||facilityTax<0||facilityTax>100000))throw Error('Invalid station tax');
 const reaction=activity==='reaction',refinery=p.hull==='Tatara'||p.hull==='Athanor';
 if(reaction&&(!refinery||p.space==='high'))throw Error('Reactions require a low/null refinery');
 if(p.hull==='NPC'&&(p.materialRig||p.timeRig))throw Error('NPC has no rigs');
 const ec=activity==='manufacturing'?({Raitaru:[150000,30000],Azbel:[200000,40000],Sotiyo:[300000,50000]} as Record<string,number[]>)[p.hull]:undefined;
 // Reactor rigs have a different security scaling than manufacturing rigs.
 const multiplier=reaction?(p.space==='null'?1.1:1):(p.space==='null'?2.1:p.space==='low'?1.9:1);
 const rig=(tier:Rig,base:number)=>Math.round(base*(tier===2?1.2:tier===1?1:0)*multiplier);
 return {...base,systemId,efficiency:{...base.efficiency,materialReductions:[ec?10000:0,rig(p.materialRig,20000)],timeReductions:[ec?.[0]??(reaction&&p.hull==='Tatara'?250000:0),rig(p.timeRig,200000)]},rates:{systemIndex:null,facilityTax:p.hull==='NPC'?2500:facilityTax,scc:40000,alphaTax:p.clone==='omega'?0:p.clone==='alpha'?2500:null,additionalTax:0,costReductions:[ec?.[1]??0]},preset:p};
}
