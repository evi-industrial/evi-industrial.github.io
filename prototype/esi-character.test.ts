import assert from 'node:assert/strict';
import {activeSkills,CharacterData} from './esi-character.ts';
const skills=[{skill_id:3380,active_skill_level:5,trained_skill_level:5},{skill_id:2495,active_skill_level:4,trained_skill_level:5}];
assert.deepEqual(activeSkills({skills}),{accounting:0,industry:5,advancedIndustry:0,reactions:0,interplanetaryConsolidation:4,planetology:0,advancedPlanetology:0,manufacturingSlots:1,reactionSlots:0});
assert.throws(()=>activeSkills({skills:[...skills,skills[0]]}));
let calls=0;const api=new CharacterData(async(id,force,scope)=>{assert.equal(id,'123');assert.equal(scope,'esi-skills.read_skills.v1');assert.equal(force,false);return 'fixture';},async(u,init)=>{calls++;assert.equal(new URL(String(u)).origin,'https://esi.evetech.net');if(String(u).includes('/skills/')){assert.equal(new Headers(init?.headers).get('authorization'),'Bearer fixture');return Response.json({skills});}assert.equal(new Headers(init?.headers).has('authorization'),false);return Response.json({name:'Jita 4-4',system_id:30000142});});
assert.equal((await api.skills('123')).interplanetaryConsolidation,4);
assert.equal((await api.station({id:'60003760',kind:'station',characterIds:['123'],name:null,systemId:null})).systemId,30000142);
assert.equal(calls,2);
console.log('PASS character active skills and public station metadata');

const attempts:string[]=[];const structure=new CharacterData(async id=>{attempts.push(id);return id;},async(_u,init)=>new Headers(init?.headers).get('authorization')==='Bearer 456'?Response.json({name:'Fixture Refinery',solar_system_id:30000142}):new Response('',{status:403}));const result=await structure.station({id:'1000000000001',kind:'structure',characterIds:['123','456'],name:null,systemId:null});assert.equal(result.name,'Fixture Refinery');assert.deepEqual(attempts,['123','456']);

const observed=new CharacterData(async(_id,_force,scope)=>{assert.ok(['esi-location.read_location.v1','esi-location.read_ship_type.v1','esi-wallet.read_character_wallet.v1','esi-clones.read_implants.v1'].includes(scope));return 'fixture';},async(u)=>{const p=new URL(String(u)).pathname;if(p.endsWith('/location/'))return Response.json({solar_system_id:30000142,station_id:60003760});if(p.endsWith('/ship/'))return Response.json({ship_type_id:670});if(p.endsWith('/wallet/'))return Response.json(123.45);if(p.endsWith('/implants/'))return Response.json([10212]);if(p==='/characters/123/')return Response.json({corporation_id:12,alliance_id:34});if(p==='/corporations/12/')return Response.json({name:'Fixture Corp'});if(p==='/alliances/34/')return Response.json({name:'Fixture Alliance'});if(p.includes('/systems/'))return Response.json({name:'Jita'});return Response.json({name:'Jita 4-4',type_id:1529});});assert.deepEqual(await observed.identity('123'),{corporationId:12,corporationName:'Fixture Corp',allianceId:34,allianceName:'Fixture Alliance'});assert.deepEqual(await observed.location('123'),{systemId:30000142,systemName:'Jita',docked:true,stationName:'Jita 4-4',stationTypeId:1529,stationId:'60003760'});assert.equal(await observed.ship('123'),670);assert.equal(await observed.wallet('123'),123.45);assert.deepEqual(await observed.implants('123'),[10212]);

import {readColonyLayout,colonyStatus} from './colony-monitor.ts';
const pins=readColonyLayout({pins:[{pin_id:123,type_id:2254,contents:[{type_id:34,amount:10}],expiry_time:'2026-12-25T12:00:00Z',extractor_details:{product_type_id:34,heads:[{}],cycle_time:900,qty_per_cycle:100}}]});assert.equal(pins[0].extractor?.quantity,100);assert.equal(pins[0].contents?.[0].quantity,10);const now=Date.parse('2026-12-25T13:00:00Z');assert.equal(colonyStatus({name:null,pins,observedAt:now,expiresAt:now+60000},now).state,'expired');assert.equal(colonyStatus({name:null,pins,observedAt:now,expiresAt:now},now).state,'unknown');assert.equal(colonyStatus(undefined,now).state,'unknown');assert.throws(()=>readColonyLayout({pins:[{pin_id:123,type_id:2254,contents:[{type_id:34,amount:-1}]}]}));

import {contentsVolume} from './colony-monitor.ts';assert.equal(contentsVolume([{id:34,quantity:100}],new Map([[34,0.01]])),1);assert.equal(contentsVolume([{id:34,quantity:100}],new Map()),null);assert.equal(contentsVolume([],new Map()),0);

import {programProgress,monitorSummary} from './colony-monitor.ts';
const program={...pins[0],install:now-2000,expiry:now+2000};
assert.equal(programProgress(program,now),0.5);assert.equal(programProgress(program,now+3000),1);assert.equal(programProgress({...program,install:null},now),null);
assert.deepEqual(monitorSummary([{capacity:5,colonies:1}],[{name:null,pins,observedAt:now,expiresAt:now+60000}],now),{capacity:5,used:1,available:4,expired:1,pending:0});
assert.deepEqual(monitorSummary([{capacity:5,colonies:1},{capacity:6,colonies:null}],[{name:null,pins,observedAt:now,expiresAt:now}],now),{capacity:11,used:null,available:null,expired:0,pending:1});

let cachedCalls=0;const cachedCharacter=new CharacterData(async()=> 'token',async()=>{cachedCalls++;return Response.json({skills},{headers:{expires:new Date(Date.now()+120000).toUTCString()}});});await cachedCharacter.skills('123');await cachedCharacter.skills('123');assert.equal(cachedCalls,1);await cachedCharacter.skills('456');assert.equal(cachedCalls,2);cachedCharacter.clearCache();await cachedCharacter.skills('123');assert.equal(cachedCalls,3);

import {facilityKind,storageSnapshot,colonyResources,observedExtractorPresence} from './colony-monitor.ts';
const facilityNames=new Map([[2524,'Barren Command Center'],[2544,'Barren Launchpad'],[2541,'Barren Storage Facility'],[2254,'Barren Extractor Control Unit'],[2482,'Temperate High-Tech Production Plant']]);
const facilities=readColonyLayout({pins:[{pin_id:1,type_id:2524,contents:[]},{pin_id:2,type_id:2544,contents:[{type_id:34,amount:500}]},{pin_id:3,type_id:2541,contents:[]},{pin_id:4,type_id:2254,extractor_details:{heads:Array(10).fill({})}},{pin_id:5,type_id:2482}]});
assert.equal(facilityKind(facilityNames.get(2482)),'high-tech');
assert.deepEqual(storageSnapshot(facilities[1],facilityNames,new Map([[2544,10000]]),new Map([[34,0.01]])),{capacity:10000,used:5,free:9995,fraction:0.0005});
assert.equal(storageSnapshot(facilities[1],facilityNames,new Map([[2544,10000]]),new Map())?.free,null);
assert.deepEqual(colonyResources(facilities,5,facilityNames),{cpuBudget:25415,powerBudget:19000,cpuSubtotal:6700,powerSubtotal:9900});
assert.equal(colonyResources([...facilities,{...facilities[0],typeId:999999}],5,facilityNames).cpuSubtotal,null);
assert.equal(observedExtractorPresence(facilities.filter(p=>p.typeId!==2254),facilityNames),'none');
assert.equal(observedExtractorPresence([{...facilities[0],typeId:999999}],facilityNames),'unknown');
assert.equal(observedExtractorPresence([{...facilities[3],extractor:null}],facilityNames),'present');

import {extractionForecast} from './colony-monitor.ts';
const dayStart=Date.parse('2026-12-25T00:00:00Z');
const forecastPin={...pins[0],install:dayStart,expiry:dayStart+86400000,extractor:{product:34,heads:10,cycle:900,quantity:6965}};
const projection=extractionForecast(forecastPin,dayStart+450000)!;
assert.equal(projection.values.length,96);assert.equal(projection.completedCycles,0);assert.equal(projection.cycleFraction,0.5);assert.equal(projection.currentOutput,projection.values[0]);assert.equal(projection.total,projection.values.reduce((a,b)=>a+b,0));assert.equal(projection.averageHourly,Math.floor(projection.total/24));assert.ok(projection.values.every(v=>Number.isSafeInteger(v)&&v>=0));
const endProjection=extractionForecast(forecastPin,dayStart+86400000)!;assert.equal(endProjection.remainingOutput,0);assert.equal(endProjection.currentOutput,null);assert.equal(endProjection.completedCycles,96);
assert.equal(extractionForecast({...forecastPin,install:null},now),null);
assert.equal(extractionForecast({...forecastPin,expiry:dayStart+1000},now),null);
assert.equal(extractionForecast({...forecastPin,extractor:{...forecastPin.extractor,cycle:15}},now),null);
assert.equal(extractionForecast({...forecastPin,extractor:{...forecastPin.extractor,quantity:null}},now),null);

// Developer documentation example: 171000 seconds, 1800-second cycles, 6965 base units.
const docProjection=extractionForecast({...forecastPin,expiry:dayStart+171000000,extractor:{...forecastPin.extractor,cycle:1800}},dayStart)!;assert.equal(docProjection.values.length,95);assert.equal(docProjection.values[0],24261);assert.equal(docProjection.values[94],5389);assert.equal(docProjection.total,789314);

assert.equal(activeSkills({skills:[{skill_id:3387,active_skill_level:5},{skill_id:24625,active_skill_level:4},{skill_id:45746,active_skill_level:5},{skill_id:45748,active_skill_level:5},{skill_id:45749,active_skill_level:5}]}).manufacturingSlots,10);assert.equal(activeSkills({skills:[{skill_id:45746,active_skill_level:5},{skill_id:45748,active_skill_level:5},{skill_id:45749,active_skill_level:5}]}).reactionSlots,11);

assert.equal(activeSkills({skills:[{skill_id:2406,active_skill_level:5},{skill_id:2403,active_skill_level:4}]}).advancedPlanetology,4);

import {searchScope} from './esi-character.ts';
const lookup=new CharacterData(async(id,force,scope)=>{assert.equal(scope,searchScope);return 'search-token';},async input=>{const url=new URL(String(input));assert.equal(url.pathname,'/characters/123/search/');assert.equal(url.searchParams.get('search'),'HY-RWO');assert.equal(url.searchParams.get('categories'),'structure,station');return Response.json({structure:[1000000000001,1000000000002],station:[]});});assert.deepEqual((await lookup.searchStations('123','HY-RWO')).map(s=>s.id),['1000000000001','1000000000002']);

assert.equal(activeSkills({skills:[{skill_id:16622,active_skill_level:4,trained_skill_level:5}]}).accounting,4);

let transientAttempts=0;const transientStation=new CharacterData(async()=>{transientAttempts++;return 'token';},async()=>new Response('',{status:503}));await assert.rejects(()=>transientStation.station({id:'1000000000001',kind:'structure',characterIds:['123','456'],name:null,systemId:null}),e=>e instanceof Error&&e.message==='Station name lookup failed');assert.equal(transientAttempts,1);
