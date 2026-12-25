import {browserStorage,originLock} from './esi-cache.ts';
import type {PublicStorage} from './esi-cache.ts';
// One conservative request budget for all browser ESI clients, no tokens or payloads persisted here.
export class EsiBudget{
 private blockedUntil=0;private lastStart=-Infinity;private tail:Promise<unknown>=Promise.resolve();
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private readonly spacing:number;private readonly storage:PublicStorage|undefined;private readonly shared:boolean;
 constructor(fetcher:typeof fetch=globalThis.fetch.bind(globalThis),clock:()=>number=Date.now,spacing=150,shared=false){this.fetcher=fetcher;this.clock=clock;this.spacing=spacing;this.shared=shared;this.storage=shared?browserStorage():undefined;}
 retryDelay(){try{const until=Number(this.storage?.getItem('eim.esi.pause.v1')??0);if(Number.isFinite(until)&&until<=this.clock()+86400000)this.blockedUntil=Math.max(this.blockedUntil,until);}catch{}return Math.max(0,this.blockedUntil-this.clock());}
 private observe(r:Response){
  const now=this.clock(),retry=r.headers.get('retry-after'),reset=r.headers.get('x-esi-error-limit-reset');
  const seconds=(s:string|null)=>s!==null&&s.trim()!==''&&Number.isFinite(Number(s))&&Number(s)>=0?Number(s)*1000:null;
  const retryDate=retry===null?NaN:Date.parse(retry);
  if(r.status===420||r.status===429||r.status===520){const delay=seconds(retry)??(Number.isFinite(retryDate)?Math.max(0,retryDate-now):null)??seconds(reset)??60000;this.blockedUntil=Math.max(this.blockedUntil,now+Math.max(1000,delay));}
  const remaining=r.headers.get('x-ratelimit-remaining'),errors=r.headers.get('x-esi-error-limit-remain');
  if(remaining!==null&&remaining.trim()!==''&&Number(remaining)<=5){const m=r.headers.get('x-ratelimit-limit')?.match(/^\d+\/(\d+)([smh])$/);const window=m?Number(m[1])*(m[2]==='h'?3600000:m[2]==='m'?60000:1000):60000;this.blockedUntil=Math.max(this.blockedUntil,now+Math.max(60000,window));}
  if(errors!==null&&errors.trim()!==''&&Number(errors)<=10)this.blockedUntil=Math.max(this.blockedUntil,now+Math.max(1000,seconds(reset)??60000));
  if(this.blockedUntil>now)try{this.storage?.setItem('eim.esi.pause.v1',String(this.blockedUntil));}catch{}
 }
 fetch:typeof fetch=(input,init)=>{
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  const task=this.tail.then(()=>originLock('eim.esi.budget.v1',this.shared,async()=>{
   if(signal?.aborted)throw Error('ESI request cancelled');
   if(this.retryDelay()>0)throw Error('ESI shared budget paused');
   const delay=this.spacing-(this.clock()-this.lastStart);if(delay>0)await new Promise<void>(resolve=>setTimeout(resolve,delay));
   if(signal?.aborted)throw Error('ESI request cancelled');
   if(this.retryDelay()>0)throw Error('ESI shared budget paused');
   this.lastStart=this.clock();const r=await this.fetcher(input,init);this.observe(r);return r;
  }));
  this.tail=task.catch(()=>{});return task;
 };
}
export const sharedEsiBudget=new EsiBudget(globalThis.fetch.bind(globalThis),Date.now,150,true);
export const guardedEsiFetch:typeof fetch=sharedEsiBudget.fetch;
