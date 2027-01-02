import {cacheExpiry} from './esi-cache.ts';
import {guardedEsiFetch,sharedEsiBudget} from './esi-budget.ts';
import {parseISK} from './interactions.ts';
export type Activity='manufacturing'|'reaction';
export type PublicIndustryData={adjusted:ReadonlyMap<number,bigint>;systems:ReadonlyMap<number,ReadonlyMap<Activity,number>>;expiresAt:number};
const validId=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function parseIndustryData(prices:unknown,systems:unknown,expiresAt:number):PublicIndustryData{
 if(!Array.isArray(prices)||!Array.isArray(systems)||!Number.isFinite(expiresAt))throw Error('Invalid public industry data');
 const adjusted=new Map<number,bigint>();const seen=new Set<number>();
 for(const x of prices){if(!x||!validId(x.type_id)||seen.has(x.type_id))throw Error('Invalid adjusted price identity');seen.add(x.type_id);if(x.adjusted_price==null)continue;if(typeof x.adjusted_price!=='number'||!Number.isFinite(x.adjusted_price)||x.adjusted_price<0)throw Error('Invalid adjusted price');adjusted.set(x.type_id,parseISK(x.adjusted_price.toFixed(2)));}
 const indices=new Map<number,Map<Activity,number>>();
 for(const s of systems){if(!s||!validId(s.solar_system_id)||indices.has(s.solar_system_id)||!Array.isArray(s.cost_indices))throw Error('Invalid system index');const map=new Map<Activity,number>();for(const c of s.cost_indices){if(c.activity!=='manufacturing'&&c.activity!=='reaction')continue;if(map.has(c.activity)||typeof c.cost_index!=='number'||!Number.isFinite(c.cost_index)||c.cost_index<0||c.cost_index>1)throw Error('Invalid cost index');map.set(c.activity,Math.round(c.cost_index*1000000));}indices.set(s.solar_system_id,map);}
 return {adjusted,systems:indices,expiresAt};
}
export class PublicIndustry{
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private cache:PublicIndustryData|null=null;private blockedUntil=0;private readonly endpointCache=new Map<string,{data:unknown;expires:number}>();
 constructor(fetcher:typeof fetch=guardedEsiFetch,clock=Date.now){this.fetcher=fetcher;this.clock=clock;}
 retryDelay(){return Math.max(60000,this.fetcher===guardedEsiFetch?sharedEsiBudget.retryDelay():0,this.blockedUntil-this.clock());}
 async get(signal?:AbortSignal){
  if(signal?.aborted||this.clock()<this.blockedUntil)throw Error('Industry request paused');
  if(this.cache&&this.cache.expiresAt>this.clock())return this.cache;
  const load=async(path:string)=>{const existing=this.endpointCache.get(path);if(existing&&existing.expires>this.clock())return existing;if(this.clock()<this.blockedUntil)throw Error('Industry request paused');const url=new URL(path,'https://esi.evetech.net');url.searchParams.set('compatibility_date','2026-12-23');url.searchParams.set('user_agent','EVE Industry Manager (https://evi-industrial.github.io/)');
   const init:RequestInit={credentials:'omit',redirect:'error',cache:'default',referrerPolicy:'no-referrer',signal};const r=this.fetcher===guardedEsiFetch?await sharedEsiBudget.fetchTimed(url,init,25000):await this.fetcher(url,{...init,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)});
   if(r.status===420||r.status===429){const seconds=Number(r.headers.get('retry-after')??r.headers.get('x-esi-error-limit-reset')??'60');this.blockedUntil=this.clock()+(Number.isFinite(seconds)?Math.max(1,seconds):60)*1000;throw Error('Industry rate limited');}
   if(!r.ok)throw Error('Industry HTTP '+r.status);
   const expires=cacheExpiry(r.headers,this.clock());if(!Number.isFinite(expires)||expires<=this.clock())throw Error('Industry revision unknown');
   const result={data:await r.json() as unknown,expires};this.endpointCache.set(path,result);return result;
  };
  const [prices,systems]=await Promise.all([load('/markets/prices/'),load('/industry/systems/')]);
  const expires=Math.min(prices.expires,systems.expires);if(signal?.aborted||expires<=this.clock())throw Error('Industry revision expired');
  const data=parseIndustryData(prices.data,systems.data,expires);this.cache=data;return data;
 }
}
