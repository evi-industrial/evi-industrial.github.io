import {browserStorage,originLock} from './esi-cache.ts';
import {EsiResourceCoordinator} from './esi-resource.ts';
import type {PublicStorage} from './esi-cache.ts';
// Shared queue: prioritize calculation dependencies without increasing the request budget.
type QueuedRequest={priority:number;queuedAt:number;signal?:AbortSignal|null;run:(slot:number)=>Promise<Response>;resolve:(r:Response)=>void;reject:(e:unknown)=>void;cancel:()=>void};
export function esiPriority(input:RequestInfo|URL):number{
 const path=new URL(input instanceof Request?input.url:String(input),'https://esi.evetech.net').pathname;
 if(/\/characters\/\d+\/assets\/$/.test(path))return 0;
 if(/\/markets\/|\/industry\/systems|\/industry\/facilities|\/characters\/\d+\/(skills|blueprints|industry\/jobs|planets)\/$/.test(path))return 1;
 if(/\/characters\/\d+\/planets\/\d+\/$/.test(path))return 2;
 return 3;
}
// One conservative request budget for all browser ESI clients, no tokens or payloads persisted here.
export class EsiBudget{
 private readonly resources?:EsiResourceCoordinator;
 private blockedUntil=0;private lastStart=-Infinity;private admission:Promise<unknown>=Promise.resolve();private readonly lanes:boolean[];private readonly queue:QueuedRequest[]=[];private counts={started:0,finished:0,failed:0,cancelled:0,peakQueued:0,queueMs:0,networkMs:0};
 private readonly fetcher:typeof fetch;private readonly clock:()=>number;private readonly spacing:number;private readonly storage:PublicStorage|undefined;private readonly shared:boolean;
 constructor(fetcher:typeof fetch=globalThis.fetch.bind(globalThis),clock:()=>number=Date.now,spacing=150,shared=false,concurrency=1,coalesce=false){this.fetcher=fetcher;this.clock=clock;this.spacing=spacing;this.shared=shared;this.storage=shared?browserStorage():undefined;this.lanes=Array.from({length:Math.max(1,Math.min(4,Math.floor(concurrency)||1))},()=>false);if(coalesce)this.resources=new EsiResourceCoordinator((input,init,timeout)=>this.enqueue(input,init,timeout));}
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
 fetch:typeof fetch=(input,init)=>this.resources?this.resources.request(input,init):this.enqueue(input,init);
 // Network timeout starts after admission, not while waiting in the shared queue.
 fetchTimed(input:RequestInfo|URL,init:RequestInit,timeoutMs:number){return this.resources?this.resources.request(input,init,timeoutMs):this.enqueue(input,init,timeoutMs);}
 diagnostics(){return {...this.counts,queued:this.queue.length,active:this.lanes.filter(Boolean).length,pauseMs:this.retryDelay(),resources:this.resources?.diagnostics()??null};}
 private pump(){
  for(let slot=0;slot<this.lanes.length;slot++){
   if(this.lanes[slot]||!this.queue.length)continue;
   // Age jobs so optional work cannot starve behind a stream of economic requests.
   const rank=(q:QueuedRequest)=>Math.max(0,q.priority-Math.floor(Math.max(0,this.clock()-q.queuedAt)/30000));
   let index=0;for(let i=1;i<this.queue.length;i++)if(rank(this.queue[i])<rank(this.queue[index]))index=i;
   const q=this.queue.splice(index,1)[0];q.signal?.removeEventListener('abort',q.cancel);this.lanes[slot]=true;
   void q.run(slot).then(value=>{this.lanes[slot]=false;q.resolve(value);this.pump();},error=>{this.lanes[slot]=false;q.reject(error);this.pump();});
  }
 }
 private enqueue(input:RequestInfo|URL,init?:RequestInit,timeoutMs?:number):Promise<Response>{
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  if(signal?.aborted){this.counts.cancelled++;return Promise.reject(Error('ESI request cancelled'));}
  return new Promise((resolve,reject)=>{
   const queuedAt=this.clock();const entry:QueuedRequest={priority:esiPriority(input),queuedAt,signal,resolve,reject,cancel:()=>{const index=this.queue.indexOf(entry);if(index<0)return;this.queue.splice(index,1);signal?.removeEventListener('abort',entry.cancel);this.counts.cancelled++;reject(Error('ESI request cancelled'));},run:async slot=>{
    try{return await originLock('eim.esi.slot.v2.'+slot,this.shared,async()=>{
     await this.admit(signal);if(signal?.aborted)throw Error('ESI request cancelled');
     const started=this.clock();this.counts.started++;this.counts.queueMs+=Math.max(0,started-queuedAt);
     try{const deadline=timeoutMs===undefined?undefined:AbortSignal.timeout(timeoutMs);const response=await this.fetcher(input,deadline?{...init,signal:signal?AbortSignal.any([signal,deadline]):deadline}:init);this.observe(response);this.counts.finished++;if(!response.ok)this.counts.failed++;return response;}finally{this.counts.networkMs+=Math.max(0,this.clock()-started);}
    });}catch(e){if(signal?.aborted)this.counts.cancelled++;else this.counts.failed++;throw e;}
   }};
   this.queue.push(entry);this.counts.peakQueued=Math.max(this.counts.peakQueued,this.queue.length);signal?.addEventListener('abort',entry.cancel,{once:true});this.pump();
  });
 }
}
export const sharedEsiBudget=new EsiBudget(globalThis.fetch.bind(globalThis),Date.now,150,true,4,true);
export const guardedEsiFetch:typeof fetch=sharedEsiBudget.fetch;
