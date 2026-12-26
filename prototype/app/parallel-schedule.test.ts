import assert from 'node:assert/strict';
import {industryCapacity,automaticJobLimit,parallelDuration,plannedCopyForecast} from './parallel-schedule.ts';
import {helium} from '../helium.ts';
import type {IndustrialRecipe} from '../catalog.ts';
const r:IndustrialRecipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing',baseSeconds:900,legacyCopyRuns:null};
const ids=['1','2','3','4'];const skills=Object.fromEntries(ids.map(id=>[id,{industry:5,advancedIndustry:5,reactions:5,interplanetaryConsolidation:5,manufacturingSlots:10,reactionSlots:11}]));const revisions=Object.fromEntries(ids.map(id=>[id,{data:[],expiresAt:1}]));
const capacity=industryCapacity(ids,skills,revisions);assert.equal(capacity.manufacturing,40);assert.equal(capacity.reaction,44);assert.equal(automaticJobLimit(6000,40,Array(30).fill(200)),200);assert.equal(automaticJobLimit(6000,40,[Infinity]),undefined);
const jobs=Array.from({length:30},()=>({productId:r.id,blueprintId:r.blueprintId,activity:r.activity,runs:200,output:8000,baseSeconds:86400}));
assert.equal(parallelDuration(jobs,new Map([[r.id,r]]),capacity,new Map([[r.blueprintId,Array(30).fill(200)]]))?.seconds,86400);
assert.equal(parallelDuration(jobs,new Map([[r.id,r]]),capacity,new Map([[r.blueprintId,[Infinity]]]))?.seconds,30*86400);
assert.equal(parallelDuration(jobs,new Map([[r.id,r]]),{...capacity,manufacturing:10},new Map([[r.blueprintId,Array(30).fill(200)]]))?.seconds,3*86400);
assert.equal(parallelDuration(jobs,new Map([[r.id,r]]),{...capacity,known:false},new Map()),null);

assert.equal(automaticJobLimit(6000,10,Array(30).fill(200)),200);assert.equal(automaticJobLimit(10000,38,Array(30).fill(200)),undefined);assert.equal(automaticJobLimit(10000,38,[Infinity,...Array(30).fill(200)]),200);assert.equal(automaticJobLimit(10000,38,Array(50).fill(200)),200);

assert.equal(automaticJobLimit(1000,30,Array(30).fill(200)),200);assert.equal(automaticJobLimit(1000,1,Array(5).fill(200)),200);assert.equal(automaticJobLimit(1000,30,Array(4).fill(200)),undefined);

const copyRecipe={...r,legacyCopyRuns:200};const config=new Map([[r.id,{me:0,te:0}]]);const one=[{productId:r.id,blueprintId:r.blueprintId,activity:r.activity,runs:10000,output:400000,baseSeconds:9000000}];const predicted=plannedCopyForecast(one,new Map([[r.id,copyRecipe]]),{...capacity,manufacturing:38},new Map([[r.blueprintId,[Infinity]]]),config);assert.equal(predicted?.assumedCopies,50);assert.equal(predicted?.jobs,50);assert.equal(predicted?.seconds,360000);assert.equal(plannedCopyForecast(jobs,new Map([[r.id,copyRecipe]]),capacity,new Map([[r.blueprintId,Array(30).fill(200)]]),config),null);
