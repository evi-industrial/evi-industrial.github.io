import assert from 'node:assert/strict';
import {discoverStations,snapshotFor} from './esi-stations.ts';
import type {CharacterAssets,Asset} from './esi-inventory.ts';
const now=Date.parse('2026-12-24T10:00:00Z');
const asset=(item_id:number,location_id:number,location_type:string,quantity:number,extra:Partial<Asset>={}):Asset=>({item_id,location_id,location_type,location_flag:'Hangar',quantity,type_id:34,is_singleton:false,...extra});
const response=(characterId:string,assets:Asset[]):CharacterAssets=>({characterId,pages:[{page:1,pages:1,lastModified:new Date(now-1000).toUTCString(),expiresAt:now+10000,assets}]});
const a=response('1',[asset(10,60003760,'station',100),asset(11,10,'item',20),asset(12,1000000000001,'other',50),asset(13,500,'other',10)]);
const b=response('2',[asset(20,60003760,'station',80),asset(21,60003760,'station',1,{is_singleton:true}),asset(22,60003760,'station',1,{type_id:4315})]);
const batch=discoverStations(['1','2'],[a,b],new Set([4315]),now);
assert.deepEqual(batch.stations.map(s=>s.id),['1000000000001','60003760']);
assert.deepEqual(batch.stations[1].characterIds,['1','2']);
assert.equal(snapshotFor(batch,'60003760',new Set([4315]),now).quantities[34],180);
assert.equal(snapshotFor(batch,'1000000000001',new Set([4315]),now).quantities[34],50);
assert.equal(snapshotFor(batch,'60003761',new Set(),now).status,'unknown');
assert.equal(snapshotFor(batch,'60003760',new Set(),now+10000).status,'unknown');
assert.throws(()=>discoverStations(['1','2'],[a],new Set(),now));
console.log('PASS station discovery, shared stock and expired revision isolation');

import {stationCandidate,mergeStations} from './esi-stations.ts';
const emptyFacility=stationCandidate('1000000000002',['2'])!;assert.equal(emptyFacility.kind,'structure');assert.equal(stationCandidate('30001159'),null);assert.equal(stationCandidate('10'),null);const merged=mergeStations(batch.stations,[{...emptyFacility,name:'HY-RWO - Sotiyo',systemId:30001159}],[{...emptyFacility,characterIds:['1']}]);assert.equal(merged.length,3);assert.deepEqual(merged.find(s=>s.id===emptyFacility.id)?.characterIds,['2','1']);assert.equal(merged.find(s=>s.id===emptyFacility.id)?.name,'HY-RWO - Sotiyo');assert.equal(snapshotFor(batch,emptyFacility.id,new Set(),now).status,'unknown');

import {retainedStationSnapshot} from './esi-stations.ts';
const stale=retainedStationSnapshot(batch,'60003760',new Set([4315]),now,now+10001);assert.equal(stale.status,'stale');assert.equal(stale.quantities[34],180);assert.equal(snapshotFor(batch,'60003760',new Set([4315]),now+10001).status,'unknown');assert.equal(retainedStationSnapshot(batch,'60003760',new Set([4315]),now+10001,now+10001).status,'unknown');assert.equal(retainedStationSnapshot(batch,'60003761',new Set(),now,now+10001).status,'unknown');

import {stationExtraAssets} from './esi-stations.ts';
const treeBatch=discoverStations(['1','2'],[response('1',[asset(100,60003760,'station',100),asset(101,60003760,'station',1,{type_id:3293,is_singleton:true}),asset(102,101,'item',250,{location_flag:'Cargo'}),asset(103,101,'item',1,{type_id:3293,is_singleton:true}),asset(104,103,'item',10,{location_flag:'Cargo'}),asset(105,60003760,'station',1,{type_id:4315,is_blueprint_copy:true}),asset(106,60003761,'station',99)]),response('2',[asset(200,60003760,'station',20)])],new Set([4315]),now);
const extras=stationExtraAssets(treeBatch,'60003760',new Set([4315]));assert.equal(snapshotFor(treeBatch,'60003760',new Set([4315]),now).quantities[34],120);assert.equal(extras.find(x=>x.quantity===250)?.path[0].id,101);assert.deepEqual(extras.find(x=>x.quantity===10)?.path.map(x=>x.id),[101,103]);assert.equal(extras.filter(x=>x.typeId===4315).length,1);assert.equal(extras.some(x=>x.quantity===99),false);assert.equal(extras.some(x=>x.quantity===100),false);assert.equal(stationExtraAssets(treeBatch,'60003761',new Set([4315])).length,0);

import {collectStationObservations} from './esi-stations.ts';
const observed:string[]=[];let recovered=false;
const loadIndividual=async(id:string)=>{if(id==='2'&&!recovered)throw Error('HTTP 503');return discoverStations([id],[id==='1'?a:b],new Set([4315]),now);};
const partial=await collectStationObservations(['1','2'],new Set([4315]),loadIndividual,s=>observed.push(...s.characters),undefined,()=>now);assert.equal(partial.batch,null);assert.deepEqual(observed,['1']);assert.ok(partial.error instanceof Error);
recovered=true;const complete=await collectStationObservations(['1','2'],new Set([4315]),loadIndividual,()=>{},undefined,()=>now);assert.ok(complete.batch);assert.equal(snapshotFor(complete.batch,'60003760',new Set([4315]),now).quantities[34],180);
const cancelled=new AbortController();cancelled.abort();await assert.rejects(collectStationObservations(['1','2'],new Set([4315]),loadIndividual,()=>assert.fail('Cancelled observation published'),cancelled.signal,()=>now));
console.log('PASS independent pilot observations, fail-closed aggregate, recovery and cancellation');

 // Nine pilot scenario: two different failures, seven usable location observations,
 // then retry the two missing revisions while retaining the seven validated ones.
 const pilots=Array.from({length:9},(_,i)=>String(i+100));
 const retained=new Map<string,ReturnType<typeof discoverStations>>(),pilotCalls=new Map<string,number>();let restored=false;
 const readPilot=async(id:string)=>{const known=retained.get(id);if(known)return known;pilotCalls.set(id,(pilotCalls.get(id)??0)+1);if(!restored&&id==='103')throw Error('HTTP 403');if(!restored&&id==='107')throw Error('HTTP 503');const n=Number(id);const one=discoverStations([id],[response(id,[asset(n*10,60003760,'station',n)])],new Set(),now);retained.set(id,one);return one;};
 const directory:string[]=[];const incomplete=await collectStationObservations(pilots,new Set(),readPilot,x=>directory.push(...x.characters),undefined,()=>now);assert.equal(incomplete.batch,null);assert.equal(directory.length,7);assert.equal(new Set(directory).size,7);
 restored=true;const full=await collectStationObservations(pilots,new Set(),readPilot,()=>{},undefined,()=>now);assert.ok(full.batch);assert.equal(snapshotFor(full.batch,'60003760',new Set(),now).quantities[34],936);assert.equal([...pilotCalls.values()].reduce((x,y)=>x+y,0),11);assert.equal(pilotCalls.get('103'),2);assert.equal(pilotCalls.get('107'),2);
 console.log('PASS nine-pilot mixed failures: seven independent observations, no partial aggregate, two missing reads retried in fixture');
