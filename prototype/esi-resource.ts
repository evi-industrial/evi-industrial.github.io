// In-flight ownership only: the existing protocol adapters still validate and cache revisions.
// Never persist keys or expose them in diagnostics: headers may contain bearer credentials.
type Consumer={resolve:(response:Response)=>void;reject:(error:unknown)=>void;detach:()=>void};
type Flight={controller:AbortController;consumers:Set<Consumer>};
type Dispatch=(input:RequestInfo|URL,init?:RequestInit,timeoutMs?:number)=>Promise<Response>;
const allowed=new Set(['method','headers','credentials','redirect','cache','referrerPolicy','referrer','mode','integrity','keepalive','signal','body']);
function requestKey(input:RequestInfo|URL,init?:RequestInit,timeoutMs?:number){
 if(input instanceof Request||init?.body!=null||(init?.method??'GET').toUpperCase()!=='GET'||Object.keys(init??{}).some(k=>!allowed.has(k)))return null;
 const url=new URL(String(input));if(url.origin!=='https://esi.evetech.net'||url.username||url.password||url.hash)return null;
 url.searchParams.sort();
 return JSON.stringify([url.href,[...new Headers(init?.headers).entries()],init?.credentials??'',init?.redirect??'',init?.cache??'',init?.referrerPolicy??'',init?.referrer??'',init?.mode??'',init?.integrity??'',init?.keepalive??false,timeoutMs??null]);
}
export class EsiResourceCoordinator{
 private readonly flights=new Map<string,Flight>();
 private counts={intents:0,shared:0,detached:0,completed:0,rejected:0};
 private readonly dispatch:Dispatch;
 constructor(dispatch:Dispatch){this.dispatch=dispatch;}
 diagnostics(){return {...this.counts,inFlight:this.flights.size};}
 request(input:RequestInfo|URL,init?:RequestInit,timeoutMs?:number):Promise<Response>{
  this.counts.intents++;
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  if(signal?.aborted)return Promise.reject(Error('ESI request cancelled'));
  let key:string|null;try{key=requestKey(input,init,timeoutMs);}catch{return this.dispatch(input,init,timeoutMs);}
  if(key===null)return this.dispatch(input,init,timeoutMs);
  let flight=this.flights.get(key);const created=!flight;
  if(!flight){flight={controller:new AbortController(),consumers:new Set()};this.flights.set(key,flight);}else this.counts.shared++;
  const current=flight,identity=key;
  const remove=()=>{if(this.flights.get(identity)===current)this.flights.delete(identity);};
  const answer=new Promise<Response>((resolve,reject)=>{
   const stop=()=>{if(!current.consumers.delete(consumer))return;consumer.detach();this.counts.detached++;reject(Error('ESI request cancelled'));if(!current.consumers.size){remove();current.controller.abort();}};
   const consumer:Consumer={resolve,reject,detach:()=>signal?.removeEventListener('abort',stop)};
   current.consumers.add(consumer);signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
  });
  if(created){
   void Promise.resolve().then(()=>this.dispatch(input,{...init,signal:current.controller.signal},timeoutMs)).then(response=>{
    remove();const consumers=[...current.consumers];current.consumers.clear();
    if(!consumers.length){void response.body?.cancel().catch(()=>{});return;}
    // Give every consumer its own readable body; give the final consumer the original.
    for(let i=0;i<consumers.length;i++){const c=consumers[i];c.detach();try{c.resolve(i===consumers.length-1?response:response.clone());this.counts.completed++;}catch(e){c.reject(e);this.counts.rejected++;}}
   },error=>{remove();for(const c of current.consumers){c.detach();c.reject(error);this.counts.rejected++;}current.consumers.clear();});
  }
  return answer;
 }
}
