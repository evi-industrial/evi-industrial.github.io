import {mapConcurrent} from './concurrent.ts';
import {cacheExpiry,browserStorage,originLock} from './esi-cache.ts';
import type {PublicStorage} from './esi-cache.ts';
import {guardedEsiFetch,sharedEsiBudget} from './esi-budget.ts';
import {parseISK,exactISK} from './interactions.ts';
export type Reference='jita-buy'|'jita-sell'|'jita-split'|'fiko-split';
export type MarketQuote={id:number;buy:bigint|null;sell:bigint|null;observedAt:number;expiresAt:number};
export const JITA=60003760,FORGE=10000002;
const validId=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
type Order={order_id:number;type_id:number;location_id:number;price:number;is_buy_order:boolean;volume_remain:number};
const money=(n:number)=>parseISK(String(n));
export function quoteOrders(id:number,orders:readonly unknown[],observedAt:number,expiresAt:number):MarketQuote{
 if(!validId(id)||!Number.isFinite(observedAt)||!Number.isFinite(expiresAt)||expiresAt<=observedAt)throw Error('Invalid market revision');
 let buy:bigint|null=null,sell:bigint|null=null;const seen=new Set<number>();
 for(const raw of orders){
  if(!raw||typeof raw!=='object')throw Error('Invalid order');
  const o=raw as Order;
  if(!validId(o.order_id)||seen.has(o.order_id)||o.type_id!==id||!validId(o.location_id)||!Number.isSafeInteger(o.volume_remain)||o.volume_remain<0||typeof o.is_buy_order!=='boolean'||!Number.isFinite(o.price)||o.price<=0)throw Error('Invalid or duplicate order');
  seen.add(o.order_id);if(o.location_id!==JITA||o.volume_remain===0)continue;
  const p=money(o.price);
  if(o.is_buy_order){if(buy===null||p>buy)buy=p;}else if(sell===null||p<sell)sell=p;
 }
 return {id,buy,sell,observedAt,expiresAt};
}
export function reference(q:MarketQuote|undefined,side:Reference,now:number,allowStale=false):string|undefined{
 if(!q||(!allowStale&&q.expiresAt<=now))return undefined;
 const value=side==='jita-buy'?q.buy:side==='jita-sell'?q.sell:q.buy===null||q.sell===null?null:side==='fiko-split'?(3n*q.buy+q.sell+2n)/4n:(q.buy+q.sell+1n)/2n;
 return value===null?undefined:exactISK(value);
}
export class JitaMarket{
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private readonly cache=new Map<number,MarketQuote>();private blockedUntil=0;
 private readonly pending=new Map<number,Promise<MarketQuote>>();private readonly failures=new Map<number,{count:number;until:number}>();private readonly pages=new Map<string,{orders:unknown[];count:number;stamp:string;expires:number}>();
 private readonly storage:PublicStorage|undefined;
 constructor(fetcher:typeof fetch=guardedEsiFetch,clock=Date.now,storage=fetcher===guardedEsiFetch?browserStorage():undefined){this.fetcher=fetcher;this.clock=clock;this.storage=storage;}
 private lookup(id:number):MarketQuote|undefined{const own=this.cache.get(id);try{const raw=this.storage?.getItem('eim.market.v1.'+id);if(raw){const v=JSON.parse(raw);const valid=(x:unknown)=>x===null||typeof x==='string'&&/^\d{1,30}$/.test(x);if(v.id===id&&valid(v.buy)&&valid(v.sell)&&Number.isFinite(v.observedAt)&&Number.isFinite(v.expiresAt)&&v.expiresAt>v.observedAt&&v.observedAt<=this.clock()&&v.observedAt>=this.clock()-7*86400000&&(!own||v.observedAt>own.observedAt)){const q:MarketQuote={id,buy:v.buy===null?null:BigInt(v.buy),sell:v.sell===null?null:BigInt(v.sell),observedAt:v.observedAt,expiresAt:v.expiresAt};this.cache.set(id,q);return q;}}}catch{}return own;}
 private remember(q:MarketQuote){this.cache.set(q.id,q);try{this.storage?.setItem('eim.market.v1.'+q.id,JSON.stringify({...q,buy:q.buy?.toString()??null,sell:q.sell?.toString()??null}));}catch{/* Storage may be unavailable; in-memory cache still protects this tab. */}}
 // Never retry sooner than the server's rate-limit window.
 refreshDelay(quotes:ReadonlyMap<number,MarketQuote>,missing:number):number{
  const now=this.clock(),expires=Math.min(...[...quotes.values()].map(q=>q.expiresAt));
  const next=missing?Math.min(now+60000,expires+1000):expires+1000;
  return Math.max(60000,this.fetcher===guardedEsiFetch?sharedEsiBudget.retryDelay():0,this.blockedUntil-now,Number.isFinite(next)?next-now:60000);
 }
 cached(ids:readonly number[]):Map<number,MarketQuote>{
  const now=this.clock(),out=new Map<number,MarketQuote>();
  for(const id of ids){const q=this.lookup(id);if(q&&q.expiresAt>now)out.set(id,q);}
  return out;
 }
 retained(ids:readonly number[]):Map<number,MarketQuote>{return new Map(ids.flatMap(id=>{const q=this.lookup(id);return q?[[id,q] as const]:[];}));}
 async get(id:number,signal?:AbortSignal):Promise<MarketQuote>{
  if(!validId(id)||signal?.aborted)throw Error('Invalid or cancelled market request');
  const existing=this.lookup(id);if(existing&&existing.expiresAt>this.clock())return existing;
  let task=this.pending.get(id);
  if(!task){task=originLock('eim.market.v1.'+id,this.fetcher===guardedEsiFetch,async()=>{const cached=this.lookup(id);if(cached&&cached.expiresAt>this.clock())return cached;const previous=this.failures.get(id);if(this.clock()<this.blockedUntil||previous&&this.clock()<previous.until)throw Error('Market request paused');try{const q=await this.load(id);this.failures.delete(id);return q;}catch(e){const count=(previous?.count??0)+1;this.failures.set(id,{count,until:this.clock()+Math.min(900000,60000*2**Math.min(count-1,4))});throw e;}});this.pending.set(id,task);const done=()=>{if(this.pending.get(id)===task)this.pending.delete(id);};void task.then(done,done);}
  if(!signal)return task;
  return new Promise<MarketQuote>((resolve,reject)=>{const stop=()=>{signal.removeEventListener('abort',stop);reject(Error('Market cancelled'));};signal.addEventListener('abort',stop,{once:true});if(signal.aborted)stop();void task.then(v=>{signal.removeEventListener('abort',stop);if(!signal.aborted)resolve(v);},e=>{signal.removeEventListener('abort',stop);reject(e);});});
 }
 private async load(id:number,signal?:AbortSignal):Promise<MarketQuote>{
  if(!validId(id)||signal?.aborted)throw Error('Invalid or cancelled market request');
  const existing=this.lookup(id);if(existing&&existing.expiresAt>this.clock())return existing;
  let pages=1,stamp='',expires=Infinity;const orders:unknown[]=[];
  for(let page=1;page<=pages;page++){
   if(signal?.aborted||this.clock()<this.blockedUntil||this.clock()>=expires)throw Error('Market request paused or expired');
   const pageKey=id+':'+page;const cachedPage=this.pages.get(pageKey);
   if(cachedPage&&cachedPage.expires>this.clock()){if(page===1){pages=cachedPage.count;stamp=cachedPage.stamp;}else if(cachedPage.count!==pages||cachedPage.stamp!==stamp)throw Error('Mixed market revisions');expires=Math.min(expires,cachedPage.expires);orders.push(...cachedPage.orders);continue;}
   const url=new URL('https://esi.evetech.net/markets/'+FORGE+'/orders/');
   url.search=new URLSearchParams({type_id:String(id),order_type:'all',page:String(page),compatibility_date:'2026-12-23',user_agent:'EVE Industry Manager (https://evi-industrial.github.io/)'}).toString();
   const init:RequestInit={credentials:'omit',redirect:'error',cache:'default',referrerPolicy:'no-referrer',signal};
   const r=this.fetcher===guardedEsiFetch?await sharedEsiBudget.fetchTimed(url,init,25000):await this.fetcher(url,{...init,signal:signal?AbortSignal.any([AbortSignal.timeout(25000),signal]):AbortSignal.timeout(25000)});
   if(r.status===420||r.status===429){const retry=r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset');const seconds=retry===null?NaN:Number(retry),date=retry===null?NaN:Date.parse(retry);this.blockedUntil=Number.isFinite(seconds)&&seconds>=0?this.clock()+Math.max(1,seconds)*1000:Number.isFinite(date)?Math.max(this.clock()+1000,date):this.clock()+60000;throw Error('Market rate limited');}
   const remaining=r.headers.get('x-ratelimit-remaining'),errorRemain=r.headers.get('x-esi-error-limit-remain');
   if(remaining!==null&&Number(remaining)<=5){const limit=r.headers.get('x-ratelimit-limit')?.match(/^\d+\/(\d+)([smh])$/);const ms=limit?Number(limit[1])*(limit[2]==='h'?3600000:limit[2]==='m'?60000:1000):60000;this.blockedUntil=Math.max(this.blockedUntil,this.clock()+Math.max(60000,ms));}
   if(errorRemain!==null&&Number(errorRemain)<=10){const reset=Number(r.headers.get('x-esi-error-limit-reset')??'60');this.blockedUntil=Math.max(this.blockedUntil,this.clock()+Math.max(60000,Number.isFinite(reset)?reset*1000:60000));}
   if(!r.ok)throw Error('Market HTTP '+r.status);
   const n=Number(r.headers.get('x-pages')),modified=r.headers.get('last-modified')??'',end=cacheExpiry(r.headers,this.clock());
   if(!Number.isSafeInteger(n)||n<1||n>1000||!Number.isFinite(Date.parse(modified))||!Number.isFinite(end)||end<=this.clock())throw Error('Unknown market revision');
   const batch:unknown=await r.json();if(!Array.isArray(batch))throw Error('Invalid market response');this.pages.set(pageKey,{orders:batch,count:n,stamp:modified,expires:end});
   if(page===1){pages=n;stamp=modified;}else if(n!==pages||modified!==stamp)throw Error('Mixed market revisions');
   expires=Math.min(expires,end);orders.push(...batch);
  }
  if(signal?.aborted||expires<=this.clock())throw Error('Market revision expired');
  const result=quoteOrders(id,orders,this.clock(),expires);this.remember(result);return result;
 }
 async partialBatch(ids:readonly number[],signal?:AbortSignal,onQuote?:(q:MarketQuote)=>void){
  const unique=[...new Set(ids)];
  const results=await mapConcurrent(unique,4,async id=>{if(signal?.aborted)throw Error('Market cancelled');try{const q=await this.get(id,signal);if(signal?.aborted)throw Error('Market cancelled');onQuote?.(q);return q;}catch{if(signal?.aborted)throw Error('Market cancelled');return null;}});
  const quotes=new Map<number,MarketQuote>(),missing:number[]=[];results.forEach((q,i)=>{if(q)quotes.set(unique[i],q);else missing.push(unique[i]);});
  return {quotes,missing};
 }
 async batch(ids:readonly number[],signal?:AbortSignal):Promise<Map<number,MarketQuote>>{
  const unique=[...new Set(ids)];const values=await mapConcurrent(unique,4,id=>this.get(id,signal));return new Map(unique.map((id,i)=>[id,values[i]]));
 }
}
