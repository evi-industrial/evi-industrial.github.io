import assert from 'node:assert/strict';
import {optimizePI,assignPilots,deadlineWindows,shoppingCost,describePI} from './pi-optimizer.ts';
import {defaultPISchedule} from './pi.ts';
import type {PIRecipe} from './acquisition-data.ts';
const recipes=new Map<number,PIRecipe>([
 [1,{id:11,tier:1,seconds:1800,output:{id:1,quantity:20},inputs:[{id:10,quantity:3000}]}],
 [2,{id:12,tier:1,seconds:1800,output:{id:2,quantity:20},inputs:[{id:20,quantity:3000}]}],
 [3,{id:13,tier:2,seconds:3600,output:{id:3,quantity:5},inputs:[{id:1,quantity:40},{id:2,quantity:40}]}],
 [4,{id:14,tier:1,seconds:1800,output:{id:4,quantity:20},inputs:[{id:40,quantity:3000}]}]
]);
const profile=[{id:'a',name:'A',maxPlanets:2,committed:0},{id:'b',name:'B',maxPlanets:2,committed:1}];
const s={...defaultPISchedule,extractHours:4,p2Hours:4,p3Hours:4,rawPerHour:6000,basicFactories:1,p2Factories:1};
const a=[{id:1,planets:1},{id:3,planets:1},{id:4,planets:1}];
const windows=deadlineWindows(a,recipes,s,4);
assert.equal(windows.get(1),2);assert.equal(windows.get(3),2);assert.equal(windows.get(4),4);
const need=new Map([[3,10],[4,100]]);
const prices=new Map([[1,100n],[2,100n],[3,2000n],[4,100n]]);
const plan=optimizePI(need,recipes,profile,s,{deadlineHours:4},prices,{brokerBps:0,logistics:500n});
assert.equal(plan.baseline,30000n);assert.ok(plan.best.savings!>0n);assert.equal(plan.best.total,plan.best.purchases!+500n);assert.equal(plan.best.savings,plan.baseline!-plan.best.total!);
assert.ok(plan.best.planets<=3);assert.ok(plan.easy.planets<=plan.best.planets);
assert.ok(plan.best.jobs.every(j=>j.hours<=plan.best.windows.get(j.id)!));
assert.ok(plan.best.jobs.every(j=>plan.best.starts.get(j.id)!+plan.best.windows.get(j.id)!<=4));
const allocated=assignPilots(profile,plan.best.jobs);assert.ok(allocated.filter(x=>x.pilot==='A').reduce((n,x)=>n+x.planets,0)<=2);
assert.ok(allocated.filter(x=>x.pilot==='B').reduce((n,x)=>n+x.planets,0)<=1);
const unknown=optimizePI(need,recipes,profile,s,{deadlineHours:4},prices,{brokerBps:0,logistics:null});assert.equal(unknown.best.savings,null);assert.ok(unknown.best.estimatedAvoidance!>0n);
const overpriced=optimizePI(need,recipes,profile,s,{deadlineHours:4},prices,{brokerBps:0,logistics:40000n});assert.equal(overpriced.best.planets,0);assert.equal(overpriced.best.savings,0n);
assert.equal(shoppingCost(new Map([[1,100]]),prices,150),20000n);
assert.equal(shoppingCost(new Map([[99,1]]),prices,0),null);
assert.equal(optimizePI(need,recipes,profile,s,{deadlineHours:4},new Map([[4,100n]]),{brokerBps:0,logistics:0n}).baseline,null);
console.log('PASS deadline-aware PI, conservative parallel capacity, procurement fees and net savings');

const flow=describePI(new Map([[1,10],[3,5]]),recipes,[{id:3,cycles:1,output:5,used:5},{id:1,cycles:2,output:40,used:40}],new Map([[1,10],[2,40]]));
assert.deepEqual(flow.find(x=>x.id===1),{id:1,required:10,ingredient:40,output:40,forProject:10,forFactory:30,buyForProject:0,buyForFactory:10,ownedForFactory:0,surplus:0});
assert.equal(flow.find(x=>x.id===2)?.buyForFactory,40);
assert.throws(()=>describePI(new Map([[3,5]]),recipes,[],new Map()),/balance/);

// A shortage of P2 may use P1 left after project allocations. Direct shortages still cannot be covered twice.
const withStock=optimizePI(new Map([[3,10]]),recipes,[{id:'c',name:'C',maxPlanets:1,committed:0}],s,{deadlineHours:4},prices,{brokerBps:0,logistics:0n},new Map([[1,80],[2,80]]));assert.equal(withStock.best.purchases,0n);assert.equal(withStock.best.savings,20000n);assert.equal(withStock.best.stockUsed.get(1),80);assert.equal(withStock.best.stockUsed.get(2),80);const ownedFlow=describePI(new Map([[3,10]]),recipes,withStock.best.jobs,withStock.best.buy,withStock.best.stockUsed);assert.equal(ownedFlow.find(x=>x.id===1)?.ownedForFactory,80);assert.equal(ownedFlow.find(x=>x.id===1)?.buyForFactory,0);

const roleProfiles=[{id:'low',name:'Factory',maxPlanets:5,committed:0,scanSkill:3},{id:'high',name:'Extractor',maxPlanets:6,committed:0,scanSkill:10},{id:'mid',name:'Mixed',maxPlanets:5,committed:0,scanSkill:6}];const roleAllocation=assignPilots(roleProfiles,[{id:3,planets:5},{id:1,planets:6}],recipes);assert.deepEqual(roleAllocation,[{pilot:'Extractor',id:1,planets:6},{pilot:'Factory',id:3,planets:5}]);const fallback=assignPilots([{id:'a',name:'Five',maxPlanets:5,committed:0},{id:'b',name:'Six',maxPlanets:6,committed:0}],[{id:3,planets:5},{id:1,planets:6}],recipes);assert.equal(fallback[0].pilot,'Six');assert.equal(fallback[1].pilot,'Five');
