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
