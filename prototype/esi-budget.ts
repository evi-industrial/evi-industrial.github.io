import {browserStorage,originLock} from './esi-cache.ts';
import type {PublicStorage} from './esi-cache.ts';
// One conservative request budget for all browser ESI clients, no tokens or payloads persisted here.
export class EsiBudget{
 private blockedUntil=0;private lastStart=-Infinity;private admission:Promise<unknown>=Promise.resolve();private readonly lanes:{tail:Promise<unknown>;queued:number}[];
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private readonly spacing:number;private readonly storage:PublicStorage|undefined;private readonly shared:boolean;
 constructor(fetcher:typeof fetch=globalThis.fetch.bind(globalThis),clock:()=>number=Date.now,spacing=150,shared=false,concurrency=1){this.fetcher=fetcher;this.clock=clock;this.spacing=spacing;this.shared=shared;this.storage=shared?browserStorage():undefined;this.lanes=Array.from({length:Math.max(1,Math.min(4,Math.floor(concurrency)||1))},()=>({tail:Promise.resolve(),queued:0}));}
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
 private async admit(signal?:AbortSignal|null){
  const task=this.admission.then(()=>originLock('eim.esi.admission.v2',this.shared,async()=>{
   if(signal?.aborted)throw Error('ESI request cancelled');
   if(this.retryDelay()>0)throw Error('ESI shared budget paused');
   let previous=this.lastStart;try{const raw=Number(this.storage?.getItem('eim.esi.last-start.v2')??0);if(Number.isFinite(raw)&&raw<=this.clock())previous=Math.max(previous,raw);}catch{}
   const delay=this.spacing-(this.clock()-previous);if(delay>0)await new Promise<void>(resolve=>setTimeout(resolve,delay));
   if(signal?.aborted)throw Error('ESI request cancelled');
   if(this.retryDelay()>0)throw Error('ESI shared budget paused');
   this.lastStart=this.clock();try{this.storage?.setItem('eim.esi.last-start.v2',String(this.lastStart));}catch{}
  }));this.admission=task.catch(()=>{});await task;
 }
 fetch:typeof fetch=(input,init)=>this.enqueue(input,init);
 // Network timeout starts after admission, not while waiting in the shared queue.
 fetchTimed(input:RequestInfo|URL,init:RequestInit,timeoutMs:number){return this.enqueue(input,init,timeoutMs);}
 private enqueue(input:RequestInfo|URL,init?:RequestInit,timeoutMs?:number){
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  let slot=0;for(let i=1;i<this.lanes.length;i++)if(this.lanes[i].queued<this.lanes[slot].queued)slot=i;
  const lane=this.lanes[slot];lane.queued++;
  const task=lane.tail.then(()=>originLock('eim.esi.slot.v2.'+slot,this.shared,async()=>{
   await this.admit(signal);if(signal?.aborted)throw Error('ESI request cancelled');
   const deadline=timeoutMs===undefined?undefined:AbortSignal.timeout(timeoutMs);const response=await this.fetcher(input,deadline?{...init,signal:signal?AbortSignal.any([signal,deadline]):deadline}:init);this.observe(response);return response;
  }));
  const done=()=>{lane.queued--;};lane.tail=task.then(done,done);return task;
 }
}
export const sharedEsiBudget=new EsiBudget(globalThis.fetch.bind(globalThis),Date.now,150,true,4);
export const guardedEsiFetch:typeof fetch=sharedEsiBudget.fetch;
