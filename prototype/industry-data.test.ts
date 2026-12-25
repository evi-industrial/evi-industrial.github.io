import assert from 'node:assert/strict';
import {PublicIndustry,parseIndustryData} from './industry-data.ts';
const now=Date.parse('2026-12-24T10:00:00Z'),expiry=now+60000;
const p=[{type_id:34,adjusted_price:5.01},{type_id:35,average_price:100},{type_id:36,adjusted_price:0}];
const s=[{solar_system_id:30000142,cost_indices:[{activity:'manufacturing',cost_index:0.012345},{activity:'reaction',cost_index:0.02}]}];
const d=parseIndustryData(p,s,expiry);assert.equal(d.adjusted.get(34),501n);assert.equal(d.adjusted.has(35),false);assert.equal(d.adjusted.get(36),0n);assert.equal(d.systems.get(30000142)?.get('manufacturing'),12345);assert.throws(()=>parseIndustryData([...p,p[0]],s,expiry));
let calls=0;const api=new PublicIndustry(async(u,init)=>{calls++;assert.equal(init?.credentials,'omit');assert.equal(new Headers(init?.headers).has('authorization'),false);return Response.json(new URL(String(u)).pathname.includes('prices')?p:s,{headers:{expires:new Date(expiry).toUTCString()}});},()=>now);
assert.equal((await api.get()).adjusted.get(34),501n);await api.get();assert.equal(calls,2);
console.log('PASS public adjusted price and industry index checks');
