import assert from 'node:assert/strict';
import {EsiBudget} from './esi-budget.ts';
import {mapConcurrent} from './concurrent.ts';
import {JitaMarket} from './market.ts';
const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
async function trial(concurrency:number){
 let active=0,peak=0;const guard=new EsiBudget(async()=>{active++;peak=Math.max(peak,active);await pause(80);active--;return new Response('[]');},Date.now,0,false,concurrency);
 const start=performance.now();await Promise.all(Array.from({length:20},()=>guard.fetch('https://esi.evetech.net/')));return {ms:performance.now()-start,peak};
}
const serial=await trial(1),parallel=await trial(4);
assert.equal(serial.peak,1);assert.equal(parallel.peak,4);assert.ok(parallel.ms<serial.ms*.55,JSON.stringify({serial,parallel}));
console.log('PERF simulated 20 x 80ms ESI responses: '+JSON.stringify({serial,parallel}));
assert.deepEqual(await mapConcurrent([1,2,3,4],2,async n=>{await pause(5*(5-n));return n*2;}),[2,4,6,8]);
let called=0;let now=Date.now();const limited=new EsiBudget(async()=>{called++;return new Response(null,{status:429,headers:{'retry-after':'60'}});},()=>now,0,false,4);
await limited.fetch('https://esi.evetech.net/');await assert.rejects(limited.fetch('https://esi.evetech.net/'));assert.equal(called,1);
const cancel=new AbortController();cancel.abort();await assert.rejects(limited.fetch('https://esi.evetech.net/',{signal:cancel.signal}));assert.equal(called,1);
const seen:number[]=[],storage=new Map<string,string>();let network=0;
const market=new JitaMarket(async input=>{network++;const id=Number(new URL(String(input)).searchParams.get('type_id'));await pause(id===34?10:120);return Response.json([{order_id:id,type_id:id,location_id:60003760,price:10,is_buy_order:true,volume_remain:1}],{headers:{'x-pages':'1','last-modified':new Date(now-1000).toUTCString(),expires:new Date(now+120000).toUTCString()}});},()=>now,{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v);}});
const task=market.partialBatch([34,35,36,37],undefined,q=>seen.push(q.id));await pause(45);assert.deepEqual(seen,[34]);await task;assert.equal(network,4);assert.equal(market.retained([34,35,36,37]).size,4);
console.log('PASS bounded ESI concurrency, cancellation, rate pause and progressive cached quotes');

// A network deadline must not expire while waiting for the shared admission lane.
const queuedBudget=new EsiBudget(async(_url,init)=>{await pause(10);if(init?.signal?.aborted)throw Error('unexpected timeout');return new Response('ok');},Date.now,90,false,1);
await queuedBudget.fetch('https://esi.evetech.net/');assert.equal(await (await queuedBudget.fetchTimed('https://esi.evetech.net/',{},50)).text(),'ok');

// High-priority inventory and prices overtake waiting optional metadata, but not running requests.
const order:string[]=[];let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});const priority=new EsiBudget(async input=>{const path=new URL(String(input)).pathname;order.push(path);if(order.length===1)await gate;return new Response('ok');},Date.now,0,false,1);
const origin='https://esi.evetech.net';const first=priority.fetch(origin+'/universe/systems/1/');const optional=priority.fetch(origin+'/universe/types/2/');const price=priority.fetch(origin+'/markets/10000002/orders/');const inventory=priority.fetch(origin+'/characters/1/assets/');const abort=new AbortController();const discarded=priority.fetch(origin+'/universe/types/3/',{signal:abort.signal});abort.abort();await assert.rejects(discarded);release();await Promise.all([first,optional,price,inventory]);assert.deepEqual(order,['/universe/systems/1/','/characters/1/assets/','/markets/10000002/orders/','/universe/types/2/']);assert.equal(priority.diagnostics().started,4);assert.equal(priority.diagnostics().cancelled,1);assert.equal(priority.diagnostics().queued,0);

// Representative workload: 9 asset revisions, 44 colonies and 9 cosmetic lookups share four lanes.
let activeRequests=0,maxActive=0;const requests:string[]=[];const workload=new EsiBudget(async input=>{activeRequests++;maxActive=Math.max(activeRequests,maxActive);requests.push(new URL(String(input)).pathname);await pause(4);activeRequests--;return new Response('ok');},Date.now,0,false,4);
const paths=[...Array.from({length:44},(_,i)=>'/characters/'+(1+i%9)+'/planets/'+(i+100)+'/'),...Array.from({length:9},(_,i)=>'/universe/systems/'+(i+1000)+'/'),...Array.from({length:9},(_,i)=>'/characters/'+(i+1)+'/assets/')];await Promise.all(paths.map(path=>workload.fetch(origin+path)));assert.equal(maxActive,4);assert.equal(new Set(requests).size,62);assert.equal(workload.diagnostics().queued,0);assert.ok(requests.slice(4,13).every(path=>path.endsWith('/assets/')));console.log('PERF 9-character / 44-colony simulated queue '+JSON.stringify(workload.diagnostics()));

 // Identical workload, baseline versus shared resource manager; simulated traffic, not live ESI.
 async function duplicateTrial(coalesce:boolean){
  let network=0;const guard=new EsiBudget(async()=>{network++;await pause(15);return Response.json({value:42});},Date.now,0,false,4,coalesce);
  const start=performance.now();const results=await Promise.all(Array.from({length:20},()=>guard.fetchTimed(origin+'/characters/1/location/',{headers:{Authorization:'Bearer fixture-a'}},25000).then(r=>r.json())));
  assert.ok(results.every(x=>x.value===42));return {network,ms:Math.round(performance.now()-start),diagnostics:guard.diagnostics()};
 }
 const duplicateBaseline=await duplicateTrial(false),duplicateCandidate=await duplicateTrial(true);assert.equal(duplicateBaseline.network,20);assert.equal(duplicateCandidate.network,1);assert.equal(duplicateCandidate.diagnostics.resources?.shared,19);console.log('PERF identical concurrent resource baseline/candidate '+JSON.stringify({duplicateBaseline,duplicateCandidate}));
 // Authorization, endpoint parameters and different HTTP freshness modes cannot share a response.
 let distinct=0;const scoped=new EsiBudget(async(_u,init)=>{distinct++;await pause(5);return new Response(new Headers(init?.headers).get('authorization')??'public');},Date.now,0,false,4,true);
 const target=origin+'/universe/structures/1000000000001/';
 const read=(token:string,query='',cache:RequestCache='no-store')=>scoped.fetchTimed(target+query,{headers:{Authorization:token},cache},25000).then(r=>r.text());
 assert.deepEqual(await Promise.all([read('Bearer a','?b=2&a=1'),read('Bearer a','?a=1&b=2'),read('Bearer b','?a=1&b=2'),read('Bearer a','?a=2&b=2'),read('Bearer a','?a=1&b=2','default')]),['Bearer a','Bearer a','Bearer b','Bearer a','Bearer a']);assert.equal(distinct,4);
 const exported=JSON.stringify(scoped.diagnostics());assert.ok(!exported.includes('Bearer')&&!exported.includes('1000000000001'));
 // One cancelled consumer cannot abort a surviving consumer.
 let sharedCalls=0;const shared=new EsiBudget(async(_u,init)=>{sharedCalls++;await pause(15);assert.ok(!init?.signal?.aborted);return new Response('survivor');},Date.now,0,false,1,true);
 const stop=new AbortController(),abandoned=shared.fetchTimed(target,{signal:stop.signal},25000),survivor=shared.fetchTimed(target,{},25000);stop.abort();await assert.rejects(abandoned);assert.equal(await (await survivor).text(),'survivor');assert.equal(sharedCalls,1);assert.equal(shared.diagnostics().resources?.inFlight,0);
 // Entire abandoned flight is cancelled; a new intent is not attached to the cancelled generation.
 const allStop=new AbortController();const gone=shared.fetchTimed(target,{signal:allStop.signal},25000);allStop.abort();await assert.rejects(gone);assert.equal(await (await shared.fetchTimed(target,{},25000)).text(),'survivor');assert.equal(sharedCalls,2);
 let recoveryCalls=0;const recovery=new EsiBudget(async()=>{recoveryCalls++;return new Response('retry',{status:recoveryCalls===1?503:200});},Date.now,0,false,4,true);
 const failed=await Promise.all([recovery.fetch(target),recovery.fetch(target)]);assert.deepEqual(failed.map(r=>r.status),[503,503]);assert.equal(recoveryCalls,1);assert.equal((await recovery.fetch(target)).status,200);assert.equal(recoveryCalls,2);
 console.log('PASS shared resource identity, response ownership, cancellation and explicit recovery');

 // Exercise the actual coalescing budget on the same 9-character/44-colony workload.
 // Three simultaneous consumers per unique path; synthetic latency, no real ESI.
 async function stress(coalesce:boolean){
  let active=0,peak=0;const calls=new Map<string,number>(),latencies:number[]=[];
  const guard=new EsiBudget(async input=>{const path=new URL(String(input)).pathname;calls.set(path,(calls.get(path)??0)+1);active++;peak=Math.max(active,peak);await pause(8);active--;return Response.json({ok:true});},Date.now,0,false,4,coalesce);
  const started=performance.now();await Promise.all(Array.from({length:3},()=>paths.map(async path=>{const t=performance.now();const result=await (await guard.fetchTimed(origin+path,{},25000)).json();assert.equal(result.ok,true);latencies.push(performance.now()-t);})).flat());
  latencies.sort((a,b)=>a-b);return {ms:Math.round(performance.now()-started),p50:Math.round(latencies[Math.floor(latencies.length*.5)]),p95:Math.round(latencies[Math.floor(latencies.length*.95)]),network:guard.diagnostics().started,unique:calls.size,peak,queued:guard.diagnostics().queued,inFlight:guard.diagnostics().resources?.inFlight??0,perKey:[...calls.values()]};
 }
 const stressBaseline=await stress(false),stressCandidate=await stress(true);
 assert.equal(stressBaseline.network,186);assert.equal(stressCandidate.network,62);assert.equal(stressCandidate.unique,62);assert.ok(stressCandidate.perKey.every(n=>n===1));assert.equal(stressCandidate.peak,4);assert.equal(stressCandidate.queued,0);assert.equal(stressCandidate.inFlight,0);
 console.log('PERF 9-pilot 44-colony overlapping consumers '+JSON.stringify({baseline:stressBaseline,candidate:stressCandidate}));
 // Actual production start spacing (150ms), deterministic rate-recovery check.
 const starts:number[]=[];const paced=new EsiBudget(async()=>{starts.push(performance.now());return new Response('ok');},Date.now,150,false,4,true);
 await Promise.all(Array.from({length:5},(_,i)=>paced.fetch(origin+'/universe/types/'+(i+1)+'/')));assert.equal(starts.length,5);
 // Wall-clock millisecond rounding can be less than one ms; no change to pacing.
 assert.ok(starts.every((t,i)=>!i||t-starts[i-1]>=149),JSON.stringify(starts));
 console.log('PERF shared admission pacing '+JSON.stringify(starts.slice(1).map((t,i)=>Math.round(t-starts[i]))));
 for(const status of [420,429,520]){let clock=100000,calls=0;const paused=new EsiBudget(async()=>{calls++;return new Response(null,{status:calls===1?status:200,headers:{'retry-after':'2'}});},()=>clock,0,false,4,true);assert.equal((await paused.fetch(target)).status,status);await assert.rejects(paused.fetch(target));clock+=1999;await assert.rejects(paused.fetch(target));assert.equal(calls,1);clock++;assert.equal((await paused.fetch(target)).status,200);assert.equal(calls,2);}
 console.log('PASS candidate stress, pacing and authoritative 420/429/520 recovery');
