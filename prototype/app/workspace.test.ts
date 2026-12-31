import assert from 'node:assert/strict';
import {defaults,savePlan,openPlan,activeAllocations,draftAllocation,draftScenario,movePriority,setProjectActive,readWorkspace,workspaceKey} from './workspace.ts';
import {initialStock,storageKey} from './model.ts';
let w=defaults();
w=savePlan(w,'Fuel A','a',1,true);
assert.equal(w.plans[0].active,true);
w={...w,selectedId:null};
w=savePlan(w,'Fuel B','b',2,true);
assert.deepEqual(activeAllocations(w,initialStock).map(p=>p.rows.find(r=>r.id===16274)?.available),[60000,0]);
assert.equal(draftAllocation(w,initialStock).find(r=>r.id===16274)?.remaining,81000);
w=openPlan(w,'a');assert.equal(draftAllocation(w,initialStock).find(r=>r.id===16274)?.remaining,21000);
w={...w,draft:{...w.draft,runs:100}};
assert.equal(w.plans[0].draft.runs,200);
assert.equal(activeAllocations(w,initialStock)[0].rows.find(r=>r.id===16274)?.quantity,81000);
assert.equal(draftAllocation(w,initialStock).find(r=>r.id===16274)?.quantity,40500);
w=savePlan(w,'Fuel A updated','unused',3);
assert.equal(w.plans.length,2);assert.equal(w.plans[0].id,'a');assert.equal(w.plans[0].draft.runs,100);
assert.equal(w.plans[0].active,true);
const restored=readWorkspace({getItem:k=>k===workspaceKey?JSON.stringify(w):null});
assert.deepEqual(restored,w);
assert.equal(readWorkspace({getItem:k=>k===storageKey?JSON.stringify({...w.draft,me:0}):null}).draft.me,0);
assert.throws(()=>readWorkspace({getItem:()=>'{'}));
assert.throws(()=>savePlan(w,' ','id',4));
assert.equal(draftAllocation({...w,settings:{...w.settings,stationId:'demo-empty'}},initialStock)[0].remaining,null);
console.log('PASS 16 workspace and active plan assertions');

const legacyIce={...w,settings:{...w.settings,iceYieldPpm:906666}};assert.equal(readWorkspace({getItem:k=>k===workspaceKey?JSON.stringify(legacyIce):null}).settings.iceYieldPpm,906000);

// An unsaved draft edit changes the whole hypothetical allocation, not the saved portfolio.
let shared=savePlan(defaults(),'First','first',1,true);
shared=savePlan({...shared,selectedId:null},'Second','second',2,true);
shared=openPlan(shared,'first');
shared={...shared,draft:{...shared.draft,runs:100}};
const scenario=draftScenario(shared,initialStock);
assert.equal(scenario.selected.rows.find(r=>r.id===16274)?.available,40500);
assert.equal(scenario.results[1].rows.find(r=>r.id===16274)?.available,19500);
assert.equal(activeAllocations(shared,initialStock)[1].rows.find(r=>r.id===16274)?.available,0);
const swapped=movePriority(shared,'second',-1);
assert.equal(draftScenario(swapped,initialStock).selected.rows.find(r=>r.id===16274)?.available,0);
assert.equal(draftScenario(setProjectActive(shared,'second',false),initialStock).selected.rows.find(r=>r.id===16274)?.available,40500);
assert.equal(draftScenario(shared,{...initialStock,stationId:'wrong'}).selected.rows.find(r=>r.id===16274)?.available,null);

import {stockRows} from './stock-view.ts';
const stockFixture={stationId:'A',status:'confirmed' as const,quantities:{1:100,2:50}};const stockNames=new Map([[1,'A'],[2,'B']]);const stockPlans=[{rows:[{id:1,name:'A',quantity:70,available:60,remaining:10}]},{rows:[{id:1,name:'A',quantity:20,available:20,remaining:0}]}];assert.deepEqual(stockRows(stockFixture,stockPlans,stockNames)?.map(r=>[r.id,r.quantity,r.reserved,r.free]),[[1,100,80,20],[2,50,0,50]]);assert.equal(stockRows({...stockFixture,status:'unknown'},stockPlans,stockNames),null);assert.equal(stockRows(stockFixture,[{rows:[{id:1,name:'A',quantity:70,available:null,remaining:null}]}],stockNames)?.[0].free,null);

const fresh=readWorkspace({getItem:()=>null});assert.equal(fresh.draft.blank,true);assert.equal(fresh.draft.runs,1);assert.equal(fresh.settings.marketMode,'live');assert.equal(fresh.settings.inventoryConfirmed,false);assert.deepEqual(fresh.settings.prices,{});assert.deepEqual(fresh.plans,[]);assert.deepEqual(readWorkspace({getItem:k=>k===workspaceKey?JSON.stringify(fresh):null}),fresh);

assert.deepEqual(stockRows({...stockFixture,status:'stale'},stockPlans,stockNames)?.map(r=>[r.id,r.quantity,r.reserved,r.free]),[[1,100,null,null],[2,50,null,null]]);

import {selectInventoryScope} from './workspace.ts';
let stationPrefs=selectInventoryScope(defaults().settings,{characterIds:['123'],stationId:'60003760'});stationPrefs=selectInventoryScope(stationPrefs,{characterIds:['456'],stationId:null});assert.equal(stationPrefs.esiSelection?.stationId,null);stationPrefs=selectInventoryScope(stationPrefs,{characterIds:['456'],stationId:'60003761'});stationPrefs=selectInventoryScope(stationPrefs,{characterIds:['123'],stationId:null});assert.equal(stationPrefs.stationId,'60003760');stationPrefs=selectInventoryScope(stationPrefs,{characterIds:null,stationId:'60003762'});stationPrefs=selectInventoryScope(stationPrefs,{characterIds:['456'],stationId:null});assert.equal(stationPrefs.stationId,'60003761');stationPrefs=readWorkspace({getItem:k=>k===workspaceKey?JSON.stringify({...defaults(),settings:stationPrefs}):null}).settings;assert.equal(selectInventoryScope(stationPrefs,{characterIds:null,stationId:null}).stationId,'60003762');assert.equal(selectInventoryScope(stationPrefs,{characterIds:['456'],stationId:null}).stationId,'esi-pending');
