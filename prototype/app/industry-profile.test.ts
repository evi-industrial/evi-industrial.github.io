import assert from 'node:assert/strict';
import {emptyProfile,plannedJobs,estimatedInstallation,estimatedGraphInstallation,validateProfile} from './industry-profile.ts';
import {helium} from '../helium.ts';
import {buildModel,initialDraft,initialStock} from './model.ts';
import {defaults,draftAllocation,savePlan,activeAllocations} from './workspace.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
const r={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing' as const,baseSeconds:900,legacyCopyRuns:null};
const p=validateProfile({...emptyProfile,systemId:'30000142',maxRuns:100,efficiency:{...emptyProfile.efficiency,materialReductions:[10000],industry:5},rates:{...emptyProfile.rates,facilityTax:10000,scc:40000,alphaTax:0,additionalTax:0}});
const jobs=plannedJobs(r,200,10,20,p);
assert.equal(jobs.jobs,2);assert.equal(jobs.units,8000);assert.equal(jobs.seconds,115200);assert.equal(jobs.materials.find(m=>m.id===16274)?.quantity,80190);
const w=defaults();w.settings.industryProfiles={[defaultRecipeKey]:p};
const rows=draftAllocation(w,initialStock);assert.equal(rows.find(m=>m.id===16274)?.remaining,20190);
assert.equal(activeAllocations(savePlan(w,'Test','p',1,true),initialStock)[0].rows.find(m=>m.id===16274)?.remaining,20190);
const data={adjusted:new Map(r.materials.map(m=>[m.id,100n])),systems:new Map([[30000142,new Map([['manufacturing' as const,50000]])]]),expiresAt:100};
const cost=estimatedInstallation(r,200,p,data,1)!;assert.equal(cost.total,2060000n);assert.equal(cost.systemIndex,50000);
assert.equal(estimatedInstallation(r,200,p,data,100),null);
const context={rows,settingsPrices:w.settings.prices,profile:p,industryData:data,market:{mode:'demo' as const,quotes:new Map(),buy:'jita-buy' as const,sell:'jita-buy' as const,now:1}};
assert.equal(buildModel(initialDraft,initialStock,'private-contract',context).installation,2060000n);
assert.equal(buildModel({...initialDraft,installation:'0'},initialStock,'private-contract',context).installation,0n);
assert.equal(buildModel(initialDraft,initialStock,'private-contract', {...context,industryData:null}).ledger.totals,null);
assert.throws(()=>validateProfile({...p,maxRuns:-1}));
console.log('PASS integrated industry profile, job splits, shared allocation and fee precedence');

const splitCost=estimatedGraphInstallation([{productId:r.id,blueprintId:r.blueprintId,runs:100},{productId:r.id,blueprintId:r.blueprintId,runs:100}],[{recipe:r,profile:p}],data,1);assert.equal(splitCost?.total,cost.total);assert.deepEqual(splitCost?.lines,cost.lines);assert.equal(estimatedGraphInstallation([{productId:r.id,blueprintId:r.blueprintId,runs:100}],[{recipe:r}],data,1),null);

import {facilityPreset,hullFor,spaceFor} from './facility-preset.ts';
const preset={hull:'Sotiyo' as const,space:'null' as const,materialRig:1 as const,timeRig:1 as const,clone:'omega' as const,taxEstimated:true};const easy=validateProfile(facilityPreset(p,'manufacturing','30000142',preset,10000));assert.deepEqual(easy.efficiency.materialReductions,[10000,42000]);assert.deepEqual(easy.efficiency.timeReductions,[300000,420000]);assert.equal(easy.rates.scc,40000);assert.equal(easy.rates.alphaTax,0);const reactor=facilityPreset(p,'reaction','30000142',{...preset,hull:'Tatara'},null);assert.deepEqual(reactor.efficiency.materialReductions,[0,22000]);assert.deepEqual(reactor.efficiency.timeReductions,[250000,220000]);assert.equal(reactor.rates.facilityTax,null);assert.equal(hullFor(35836,'structure'),'Tatara');assert.equal(spaceFor(-0.1),'null');assert.throws(()=>facilityPreset(p,'reaction','30000142',preset,10000));

const namedStationPreset=validateProfile(facilityPreset(p,'manufacturing','30000142',{...preset,stationId:'60003760'},10000));assert.equal(namedStationPreset.preset?.stationId,'60003760');assert.throws(()=>validateProfile({...namedStationPreset,preset:{...namedStationPreset.preset!,stationId:'invalid'}}));
