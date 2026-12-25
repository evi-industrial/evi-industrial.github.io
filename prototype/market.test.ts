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
