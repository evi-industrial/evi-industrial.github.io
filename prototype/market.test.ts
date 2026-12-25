import assert from 'node:assert/strict';
import {JitaMarket,JITA,quoteOrders,reference} from './market.ts';
const now=Date.parse('2026-12-24T10:00:00Z'),expiry=now+60000;
const order=(id:number,price:number,buy:boolean,location=JITA)=>({order_id:id,type_id:34,location_id:location,price,is_buy_order:buy,volume_remain:10});
const rows=[order(1,5.01,true),order(2,5.05,true),order(3,6,false),order(4,5.50,false),order(5,99,true,123)];
const q=quoteOrders(34,rows,now,expiry);
assert.equal(q.buy,505n);assert.equal(q.sell,550n);assert.equal(reference(q,'jita-buy',now),'5.05');assert.equal(reference(q,'jita-split',now),'5.28');
assert.equal(reference(q,'jita-sell',expiry),undefined);
assert.equal(reference(quoteOrders(34,[],now,expiry),'jita-buy',now),undefined);
assert.throws(()=>quoteOrders(34,[rows[0],rows[0]],now,expiry));
let requests=0;
const api=new JitaMarket(async(input,init)=>{requests++;const u=new URL(String(input));assert.equal(u.pathname,'/markets/10000002/orders/');assert.equal(u.searchParams.get('type_id'),'34');assert.equal(init?.credentials,'omit');assert.equal(new Headers(init?.headers).has('authorization'),false);return Response.json(rows,{headers:{'x-pages':'1','last-modified':new Date(now-1000).toUTCString(),expires:new Date(expiry).toUTCString()}});},()=>now);
assert.equal((await api.get(34)).buy,505n);assert.equal((await api.get(34)).sell,550n);assert.equal(requests,1);
let calls=0;const limited=new JitaMarket(async()=>{calls++;return new Response(null,{status:429,headers:{'retry-after':'30'}});},()=>now);
await assert.rejects(limited.get(34));await assert.rejects(limited.get(34));assert.equal(calls,1);
const mixed=new JitaMarket(async(input)=>Response.json([],{headers:{'x-pages':'2','last-modified':new Date(now-Number(new URL(String(input)).searchParams.get('page'))*1000).toUTCString(),expires:new Date(expiry).toUTCString()}}),()=>now);
await assert.rejects(mixed.get(34));
console.log('PASS Jita quote, expiry, cache and pagination checks');

const partial=new JitaMarket(async(input)=>{const id=Number(new URL(String(input)).searchParams.get('type_id'));if(id===35)return new Response(null,{status:503});return Response.json([{...rows[0],type_id:id}],{headers:{'x-pages':'1','last-modified':new Date(now-1000).toUTCString(),expires:new Date(expiry).toUTCString()}});},()=>now);
const result=await partial.partialBatch([34,35,36,34]);assert.deepEqual([...result.quotes.keys()],[34,36]);assert.deepEqual(result.missing,[35]);

assert.equal(partial.refreshDelay(result.quotes,result.missing.length),60000);assert.equal(partial.refreshDelay(new Map(),3),60000);assert.equal(limited.refreshDelay(new Map(),1),60000);assert.equal(api.refreshDelay(api.cached([34]),0),61000);assert.deepEqual([...api.cached([34,99]).keys()],[34]);

assert.equal(reference(q,'fiko-split',now),'5.16');assert.equal(reference({...q,sell:null},'fiko-split',now),undefined);

let t=now,network=0;let release:()=>void=()=>{};const slow=new JitaMarket(async()=>{network++;await new Promise<void>(r=>release=r);return Response.json(rows,{headers:{'x-pages':'1','last-modified':new Date(t-1000).toUTCString(),expires:new Date(t+120000).toUTCString()}});},()=>t);
const a=slow.get(34),b=slow.get(34);await new Promise<void>(r=>setImmediate(r));assert.equal(network,1);release();await Promise.all([a,b]);assert.equal(network,1);await slow.get(34);assert.equal(network,1);
t+=120001;assert.equal(reference(slow.retained([34]).get(34),'jita-buy',t),undefined);assert.equal(reference(slow.retained([34]).get(34),'jita-buy',t,true),'5.05');
let attempts=0;const bad=new JitaMarket(async()=>{attempts++;return new Response(null,{status:503});},()=>t);
await assert.rejects(bad.get(34));await assert.rejects(bad.get(34));assert.equal(attempts,1);t+=60001;await assert.rejects(bad.get(34));assert.equal(attempts,2);t+=60001;await assert.rejects(bad.get(34));assert.equal(attempts,2);
let lowCalls=0;const low=new JitaMarket(async()=>{lowCalls++;return Response.json(rows,{headers:{'x-pages':'1','last-modified':new Date(t-1000).toUTCString(),expires:new Date(t+120000).toUTCString(),'x-ratelimit-remaining':'4','x-ratelimit-limit':'150/15m'}});},()=>t);await low.get(34);await assert.rejects(low.get(35));assert.equal(lowCalls,1);assert.ok(low.refreshDelay(new Map(),1)>=900000);
let pageCalls=0;const partialPages=new JitaMarket(async(input)=>{pageCalls++;const page=new URL(String(input)).searchParams.get('page');return page==='2'?new Response(null,{status:503}):Response.json(rows,{headers:{'x-pages':'2','last-modified':new Date(t-1000).toUTCString(),expires:new Date(t+300000).toUTCString()}});},()=>t);await assert.rejects(partialPages.get(34));t+=60001;await assert.rejects(partialPages.get(34));assert.equal(pageCalls,3);

import {EsiBudget} from './esi-budget.ts';
let sharedNow=now,sharedCalls=0;const guard=new EsiBudget(async()=>{sharedCalls++;return new Response(null,{status:429,headers:{'retry-after':'120'}});},()=>sharedNow,0);
await guard.fetch('https://esi.evetech.net/markets/10000002/orders/');await assert.rejects(guard.fetch('https://esi.evetech.net/industry/systems/'));assert.equal(sharedCalls,1);assert.equal(guard.retryDelay(),120000);
sharedNow+=120001;await guard.fetch('https://esi.evetech.net/industry/systems/');assert.equal(sharedCalls,2);

import {cacheExpiry} from './esi-cache.ts';
assert.equal(cacheExpiry(new Headers({'cache-control':'public, max-age=300',age:'30',expires:new Date(now+1000).toUTCString()}),now),now+270000);
assert.equal(cacheExpiry(new Headers({'cache-control':'no-cache, max-age=300'}),now),now);
assert.equal(cacheExpiry(new Headers({expires:new Date(now+120000).toUTCString()}),now),now+120000);
const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
let publicCalls=0;const fetchPublic:typeof fetch=async()=>{publicCalls++;return Response.json(rows,{headers:{'x-pages':'1','last-modified':new Date(now-1000).toUTCString(),'cache-control':'public, max-age=300'}});};
const beforeReload=new JitaMarket(fetchPublic,()=>now,storage);await beforeReload.get(34);
const afterReload=new JitaMarket(fetchPublic,()=>now+60000,storage);assert.equal((await afterReload.get(34)).buy,505n);assert.equal(publicCalls,1);
