import assert from 'node:assert/strict';
import {ProductionAssets,readBlueprints,readColonies,readJobs,stationBlueprints,blueprintScope,planetScope} from './esi-production-assets.ts';
const now=Date.parse('2026-12-24T10:00:00Z'),expires=new Date(now+60000).toUTCString();
const b={item_id:1,type_id:4315,location_id:60003760,location_flag:'Hangar',quantity:-2,runs:200,material_efficiency:10,time_efficiency:20};
const records=readBlueprints([b,{...b,item_id:2,quantity:3,runs:-1},{...b,item_id:3,location_flag:'Cargo'}]);
assert.equal(stationBlueprints(records,4315,'60003760').length,2);assert.equal(stationBlueprints(records,4315,'60003761').length,0);
assert.throws(()=>readBlueprints([b,b]));assert.throws(()=>readBlueprints([{...b,quantity:-1}]));
const c={planet_id:123,solar_system_id:30000142,num_pins:20,upgrade_level:5,planet_type:'barren'};
assert.equal(readColonies([c])[0].pins,20);assert.throws(()=>readColonies([c,c]));
let calls=0;
const api=new ProductionAssets(async(id,force,scope)=>{assert.equal(id,'123');assert.equal(force,false);assert.ok([blueprintScope,planetScope].includes(scope));return 'fixture';},async(input,init)=>{calls++;const u=new URL(String(input));assert.equal(u.origin,'https://esi.evetech.net');assert.equal(init?.redirect,'error');assert.equal(new Headers(init?.headers).get('authorization'),'Bearer fixture');return Response.json(u.pathname.endsWith('/planets/')?[c]:[{...b,item_id:Number(u.searchParams.get('page'))}],{headers:{expires,'x-pages':'2','last-modified':new Date(now-1000).toUTCString()}});},()=>now);
assert.equal((await api.blueprints('123')).data.length,2);assert.equal((await api.colonies('123')).data.length,1);assert.equal(calls,3);
const mixed=new ProductionAssets(async()=> 'fixture',async(input)=>Response.json([b],{headers:{expires,'x-pages':'2','last-modified':new Date(now-Number(new URL(String(input)).searchParams.get('page'))*1000).toUTCString()}}),()=>now);
await assert.rejects(mixed.blueprints('123'),/Mixed revisions/);
console.log('PASS blueprint ownership revisions, colony counts and scoped authorization');

assert.deepEqual(readJobs([{job_id:100,blueprint_id:1,status:'active'}]),[{id:100,blueprintId:1,status:'active'}]);
assert.throws(()=>readJobs([{job_id:100,blueprint_id:1,status:'invalid'}]));
const jobApi=new ProductionAssets(async(id,force,scope)=>{assert.equal(scope,'esi-industry.read_character_jobs.v1');return 'fixture';},async(input)=>{const u=new URL(String(input));assert.equal(u.pathname,'/characters/123/industry/jobs/');assert.equal(u.searchParams.get('include_completed'),'false');return Response.json([],{headers:{expires}});},()=>now);
assert.deepEqual((await jobApi.jobs('123')).data,[]);

await api.blueprints('123');await api.colonies('123');assert.equal(calls,3);

assert.equal(readJobs([{job_id:101,blueprint_id:2,facility_id:1000000000001,status:'active'}])[0].facilityId,1000000000001);
