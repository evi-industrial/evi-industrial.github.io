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

assert.equal(effectivePIProfiles([],c,s,{'123':2},{'123':4})[0].committed,4);
assert.equal(effectivePIProfiles([],c,s,{}, {'123':4}).length,0);
assert.equal(effectivePIProfiles([],c,s,{'123':0},{'123':6}).length,0);

import {facilityPreset} from './facility-preset.ts';
const stationPreset=facilityPreset(emptyProfile,'manufacturing','30000142',{hull:'NPC',space:'high',materialRig:0,timeRig:0,clone:'omega',taxEstimated:false,stationId:'60003760'},null);const kept=effectiveIndustryProfiles({a:stationPreset},['a'],undefined,30000142,'60003760');assert.equal(kept.a.rates.scc,40000);const changed=effectiveIndustryProfiles({a:stationPreset},['a'],undefined,30000144,'60003761');assert.equal(changed.a.rates.facilityTax,null);assert.equal(changed.a.systemId,'30000144');
