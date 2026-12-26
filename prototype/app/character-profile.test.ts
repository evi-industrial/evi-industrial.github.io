import assert from 'node:assert/strict';
import {effectiveIndustryProfiles,effectivePIProfiles} from './character-profile.ts';
import {emptyProfile} from './industry-profile.ts';
const skill={industry:5,advancedIndustry:4,reactions:3,interplanetaryConsolidation:4};
const profiles=effectiveIndustryProfiles({},['a'],skill,30000142);
assert.equal(profiles.a.efficiency.industry,5);assert.equal(profiles.a.systemId,'30000142');
const manual={a:{...emptyProfile,systemId:'123',efficiency:{...emptyProfile.efficiency,industry:2}}};
assert.equal(effectiveIndustryProfiles(manual,['a'],skill,30000142).a.efficiency.industry,2);
assert.equal(effectiveIndustryProfiles(manual,['a'],skill,30000142).a.systemId,'123');
const c=[{id:'123',name:'Pilot'}],s={'123':skill};
assert.deepEqual(effectivePIProfiles([],c,s,{}),[]);
assert.deepEqual(effectivePIProfiles([{id:'manual',name:'Pilot',maxPlanets:6,committed:0}],c,s,{'123':2}),[{id:'esi:123',name:'Pilot',maxPlanets:5,committed:2}]);
assert.deepEqual(effectivePIProfiles([],c,s,{'123':6}),[]);
console.log('PASS active skill profile, manual precedence and explicit PI availability');

assert.equal(effectivePIProfiles([],c,s,{'123':2},{'123':4})[0].committed,2);
assert.equal(effectivePIProfiles([],c,s,{}, {'123':4})[0].committed,0);
assert.equal(effectivePIProfiles([],c,s,{'123':0},{'123':6}).length,0);

import {facilityPreset} from './facility-preset.ts';
const stationPreset=facilityPreset(emptyProfile,'manufacturing','30000142',{hull:'NPC',space:'high',materialRig:0,timeRig:0,clone:'omega',taxEstimated:false,stationId:'60003760'},null);const kept=effectiveIndustryProfiles({a:stationPreset},['a'],undefined,30000142,'60003760');assert.equal(kept.a.rates.scc,40000);const changed=effectiveIndustryProfiles({a:stationPreset},['a'],undefined,30000144,'60003761');assert.equal(changed.a.rates.facilityTax,null);assert.equal(changed.a.systemId,'30000144');

import {preferredStation,automaticFacility} from './setup.ts';import {helium} from '../helium.ts';const st={id:'60003760',kind:'station' as const,name:'Jita fixture',systemId:30000142,characterIds:['123']};assert.equal(preferredStation([st],'123'),st.id);assert.equal(preferredStation([st,{...st,id:'60003761'}],'123'),undefined);assert.equal(preferredStation([st,{...st,id:'60003761'}],'123','60003761'),'60003761');const auto=automaticFacility({...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null},st,0.9,skill);assert.equal(auto?.rates.facilityTax,2500);assert.equal(auto?.rates.alphaTax,2500);assert.equal(auto?.efficiency.industry,5);assert.equal(auto?.preset?.automatic,true);

import {sharedActivityProfile,resolveActivityProfiles,stationForActivity} from './character-profile.ts';import {defaults} from './workspace.ts';import type {CurrentCatalog} from '../current-catalog.ts';
const m={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing' as const,baseSeconds:900,legacyCopyRuns:null};const mr={...m,id:777,blueprintId:778};const rr={...m,id:999,blueprintId:998,activity:'reaction' as const};const cc:CurrentCatalog={release:'fixture',recipes:new Map<string,import('../catalog.ts').IndustrialRecipe>([['4315:m:4247',m],['778:m:777',mr],['998:r:999',rr]]),names:new Map(),groups:new Map([[m.id,'Fuel Blocks'],[777,'Components'],[999,'Intermediate Materials']])};
const mf=facilityPreset(emptyProfile,'manufacturing','30000142',{hull:'Sotiyo',space:'null',materialRig:2,timeRig:2,clone:'omega',taxEstimated:false,stationId:'60003760'},10000);const rf=facilityPreset(emptyProfile,'reaction','30000144',{hull:'Tatara',space:'null',materialRig:0,timeRig:0,clone:'omega',taxEstimated:false,stationId:'60003761'},20000);
const ss={...defaults().settings,productionStation:'60003760',reactionStation:'60003761',activityProfiles:{manufacturing:{...mf,rigGroups:['Fuel Blocks']},reaction:rf}};
const result=resolveActivityProfiles(ss,cc,[...cc.recipes.keys()],skill,[],{});assert.equal(result['4315:m:4247'].efficiency.materialReductions[1],50400);assert.equal(result['778:m:777'].efficiency.materialReductions[1],0);assert.equal(result['778:m:777'].rates.facilityTax,10000);assert.equal(result['998:r:999'].rates.facilityTax,20000);assert.equal(result['998:r:999'].systemId,'30000144');assert.equal(stationForActivity(ss,'reaction'),'60003761');assert.equal(sharedActivityProfile(ss,'manufacturing',cc)?.preset?.hull,'Sotiyo');

const dontSleep={id:'1000000000001',kind:'structure' as const,name:"HY-RWO - I Don't Sleep I Just Dream",systemId:30001159,typeId:35827,characterIds:['123']};
const ds=automaticFacility(m,dontSleep,undefined,skill)!;assert.deepEqual(ds.efficiency.materialReductions,[10000,42000]);assert.deepEqual(ds.efficiency.timeReductions,[300000,420000]);assert.equal(ds.rates.facilityTax,10000);assert.equal(ds.rates.systemIndex,null);assert.deepEqual(ds.rates.costReductions,[50000]);assert.equal(ds.rigAssumed,true);assert.equal(ds.preset?.taxEstimated,false);
const old={...defaults().settings,productionStation:dontSleep.id,industryProfiles:{'4315:m:4247':facilityPreset(emptyProfile,'manufacturing','30001159',{hull:'Sotiyo',space:'null',materialRig:0,timeRig:0,clone:'omega',taxEstimated:false,stationId:dontSleep.id},10000)}};
const dsResolved=resolveActivityProfiles(old,cc,[...cc.recipes.keys()],skill,[dontSleep],{});assert.equal(dsResolved['4315:m:4247'].efficiency.materialReductions[1],42000);assert.equal(dsResolved['778:m:777'].efficiency.materialReductions[1],42000);assert.notEqual(dsResolved['998:r:999']?.preset?.stationId,dontSleep.id);
assert.equal(automaticFacility(m,{...dontSleep,systemId:30000142},undefined,skill),undefined);
const explicit={...old,activityProfiles:{manufacturing:{...ds,rigAssumed:false,rigGroups:['Fuel Blocks']}}};assert.equal(resolveActivityProfiles(explicit,cc,['778:m:777'],skill,[dontSleep],{})['778:m:777'].efficiency.materialReductions[1],0);

// A selected nullsec Tatara receives the user's T1 planning assumption, not a verified identity/tax claim.
const tatara={id:'1000000000002',kind:'structure' as const,name:'Reaction fixture',systemId:30001159,typeId:35836,characterIds:['123']};const reactionDefault=automaticFacility(rr,tatara,-0.5,skill)!;assert.deepEqual(reactionDefault.efficiency.materialReductions,[0,22000]);assert.deepEqual(reactionDefault.efficiency.timeReductions,[250000,220000]);assert.equal(reactionDefault.rates.facilityTax,10000);assert.equal(reactionDefault.rates.systemIndex,null);assert.equal(reactionDefault.rigAssumed,true);assert.equal(reactionDefault.preset?.taxEstimated,true);assert.equal(automaticFacility(rr,tatara,0.9,skill),undefined);assert.equal(automaticFacility(rr,tatara,undefined,skill),undefined);

// Existing full colonies may be reallocated in a forecast, never mistaken for physically empty slots.
const six={...skill,interplanetaryConsolidation:5};assert.equal(effectivePIProfiles([],c,{'123':six},{},{'123':6})[0].committed,0);assert.equal(effectivePIProfiles([],c,{'123':six},{'123':6},{'123':6})[0].committed,6);
