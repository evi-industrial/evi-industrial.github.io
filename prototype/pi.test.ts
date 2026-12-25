import assert from 'node:assert/strict';
import {evaluatePI,availablePlanets,recommendPI,piDemand,defaultPISchedule} from './pi.ts';
import type {PIRecipe} from './acquisition-data.ts';
const recipes=new Map<number,PIRecipe>([
 [1,{id:11,tier:1,seconds:1800,output:{id:1,quantity:20},inputs:[{id:10,quantity:3000}]}],
 [2,{id:12,tier:1,seconds:1800,output:{id:2,quantity:20},inputs:[{id:20,quantity:3000}]}],
 [3,{id:13,tier:2,seconds:3600,output:{id:3,quantity:5},inputs:[{id:1,quantity:40},{id:2,quantity:40}]}]
]);
const schedule={...defaultPISchedule,extractHours:2,p2Hours:1,p3Hours:0,rawPerHour:6000,basicFactories:1,p2Factories:1};
const prices=new Map([[1,100n],[2,100n],[3,2000n]]);
assert.equal(availablePlanets([{id:'a',name:'A',maxPlanets:6,committed:2},{id:'b',name:'B',maxPlanets:5,committed:2}]),7);
assert.throws(()=>availablePlanets([{id:'a',name:'A',maxPlanets:7,committed:0}]));
assert.equal(piDemand([{id:3,name:'P2',quantity:10,available:null,remaining:null}],recipes),null);
const demand=new Map([[3,10]]);
const factory=evaluatePI(demand,recipes,[{id:3,planets:1}],schedule,3,prices);
assert.equal(factory.buy.get(3),5);assert.equal(factory.buy.get(1),40);assert.equal(factory.purchase,18000n);
const chain=evaluatePI(demand,recipes,[{id:3,planets:1},{id:1,planets:1},{id:2,planets:1}],schedule,3,prices);
assert.deepEqual([...chain.buy],[[3,5]]);assert.equal(chain.grossAvoided,10000n);
assert.throws(()=>evaluatePI(demand,recipes,[{id:3,planets:4}],schedule,3,prices));
const twoFactories=evaluatePI(demand,recipes,[{id:3,planets:2},{id:1,planets:1}],schedule,3,prices);
assert.deepEqual([...twoFactories.buy],[[2,80]]);assert.equal(twoFactories.purchase,8000n);
const all:bigint[]=[];for(let a=0;a<=3;a++)for(let b=0;b<=3-a;b++)for(let c=0;c<=3-a-b;c++){const assignments=[{id:1,planets:a},{id:2,planets:b},{id:3,planets:c}].filter(x=>x.planets>0);all.push(evaluatePI(demand,recipes,assignments,schedule,3,prices).purchase!);}
assert.equal(recommendPI(demand,recipes,3,schedule,prices).best.purchase,all.reduce((min,x)=>x<min?x:min));
assert.equal(recommendPI(demand,recipes,3,schedule,new Map()).estimated,false);
assert.equal(demand.get(3),10);
console.log('PASS PI capacity, stage yields, input purchase and recommendation checks');
