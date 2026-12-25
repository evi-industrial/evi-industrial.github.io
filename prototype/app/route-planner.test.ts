import assert from 'node:assert/strict';
import {readCurrent} from '../current-catalog.ts';
import {readFileSync} from 'node:fs';
import {reactionIndex,reactionForecast,inventionTargets,inventionForecast} from './route-planner.ts';
const c=readCurrent(JSON.parse(readFileSync(new URL('../public/catalog-current.json',import.meta.url),'utf8')));const index=reactionIndex(c);
const advanced=[...index.values()].find(rs=>rs.length===1&&rs[0].materials.some(m=>index.get(m.id)?.length===1))![0];
const plan=reactionForecast([{id:advanced.id,name:advanced.name,quantity:advanced.output+1,available:0,remaining:advanced.output+1}],index)!;assert.equal(plan.jobs[0].runs,2);assert.ok(plan.jobs.length>1);assert.ok(plan.inputs.size>0);assert.equal(reactionForecast([{id:advanced.id,name:advanced.name,quantity:1,available:null,remaining:null}],index),null);
const invented=[...c.recipes.values()].find(r=>c.inventions?.has(r.blueprintId))!;const target=inventionTargets(c,invented,20)[0];assert.equal(target.runs,20);const route=target.routes[0],forecast=inventionForecast(route,20,10);assert.equal(forecast.successful,Math.ceil(20/(10*route.copies)));assert.equal(forecast.attempts,Math.ceil(forecast.successful/route.chance));for(const m of forecast.materials)assert.equal(m.quantity,route.materials.find(x=>x.id===m.id)!.quantity*forecast.attempts);
assert.deepEqual(inventionTargets(c,c.recipes.get('4315:m:4247')!,200),[]);console.log('PASS reaction chain and invention assumptions using pinned SDE');
