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
export function reference(q:MarketQuote|undefined,side:Reference,now:number):string|undefined{
 if(!q||q.expiresAt<=now)return undefined;
 const value=side==='jita-buy'?q.buy:side==='jita-sell'?q.sell:q.buy===null||q.sell===null?null:side==='fiko-split'?(3n*q.buy+q.sell+2n)/4n:(q.buy+q.sell+1n)/2n;
 return value===null?undefined:exactISK(value);
}
export class JitaMarket{
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private readonly cache=new Map<number,MarketQuote>();private blockedUntil=0;
 constructor(fetcher:typeof fetch=globalThis.fetch.bind(globalThis),clock=Date.now){this.fetcher=fetcher;this.clock=clock;}
 // Never retry sooner than the server's rate-limit window.
 refreshDelay(quotes:ReadonlyMap<number,MarketQuote>,missing:number):number{
  const now=this.clock(),expires=Math.min(...[...quotes.values()].map(q=>q.expiresAt));
  const next=missing?Math.min(now+60000,expires+1000):expires+1000;
  return Math.max(1000,this.blockedUntil-now,Number.isFinite(next)?next-now:60000);
 }
 cached(ids:readonly number[]):Map<number,MarketQuote>{
  const now=this.clock(),out=new Map<number,MarketQuote>();
  for(const id of ids){const q=this.cache.get(id);if(q&&q.expiresAt>now)out.set(id,q);}
  return out;
 }
 async get(id:number,signal?:AbortSignal):Promise<MarketQuote>{
  if(!validId(id)||signal?.aborted)throw Error('Invalid or cancelled market request');
  const existing=this.cache.get(id);if(existing&&existing.expiresAt>this.clock())return existing;
  let pages=1,stamp='',expires=Infinity;const orders:unknown[]=[];
  for(let page=1;page<=pages;page++){
   if(signal?.aborted||this.clock()<this.blockedUntil||this.clock()>=expires)throw Error('Market request paused or expired');
   const url=new URL('https://esi.evetech.net/markets/'+FORGE+'/orders/');
   url.search=new URLSearchParams({type_id:String(id),order_type:'all',page:String(page),compatibility_date:'2026-12-23',user_agent:'EVE Industry Manager (https://evi-industrial.github.io/)'}).toString();
   const timeout=AbortSignal.timeout(25000);
   const r=await this.fetcher(url,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([timeout,signal]):timeout});
   if(r.status===420||r.status===429){const retry=r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset');const seconds=retry===null?NaN:Number(retry),date=retry===null?NaN:Date.parse(retry);this.blockedUntil=Number.isFinite(seconds)&&seconds>=0?this.clock()+Math.max(1,seconds)*1000:Number.isFinite(date)?Math.max(this.clock()+1000,date):this.clock()+60000;throw Error('Market rate limited');}
   if(!r.ok)throw Error('Market HTTP '+r.status);
   const n=Number(r.headers.get('x-pages')),modified=r.headers.get('last-modified')??'',end=Date.parse(r.headers.get('expires')??'');
   if(!Number.isSafeInteger(n)||n<1||n>1000||!Number.isFinite(Date.parse(modified))||!Number.isFinite(end)||end<=this.clock())throw Error('Unknown market revision');
   if(page===1){pages=n;stamp=modified;}else if(n!==pages||modified!==stamp)throw Error('Mixed market revisions');
   expires=Math.min(expires,end);
   const batch:unknown=await r.json();if(!Array.isArray(batch))throw Error('Invalid market response');orders.push(...batch);
  }
  if(signal?.aborted||expires<=this.clock())throw Error('Market revision expired');
  const result=quoteOrders(id,orders,this.clock(),expires);this.cache.set(id,result);return result;
 }
 async partialBatch(ids:readonly number[],signal?:AbortSignal,onQuote?:(q:MarketQuote)=>void){
  const quotes=new Map<number,MarketQuote>(),missing:number[]=[];
  for(const id of new Set(ids)){if(signal?.aborted)throw Error('Market cancelled');try{const q=await this.get(id,signal);if(signal?.aborted)throw Error('Market cancelled');quotes.set(id,q);onQuote?.(q);}catch{if(signal?.aborted)throw Error('Market cancelled');missing.push(id);}}
  return {quotes,missing};
 }
 async batch(ids:readonly number[],signal?:AbortSignal):Promise<Map<number,MarketQuote>>{
  const out=new Map<number,MarketQuote>();
  for(const id of new Set(ids)){if(signal?.aborted)throw Error('Market cancelled');out.set(id,await this.get(id,signal));}
  return out;
 }
}
