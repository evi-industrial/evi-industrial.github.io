import {useEffect,useMemo,useRef,useState} from 'react';
import type {JitaMarket,MarketQuote} from '../market.ts';
type Status='idle'|'loading'|'ready'|'partial'|'error'|'stale';
// Shared transport, atomic publication, no clearing during refresh. All consumers use cache before network.
export function useMarketQuotes(market:JitaMarket,key:string,enabled:boolean){
 const empty=useMemo(()=>new Map<number,MarketQuote>(),[]);
 const [state,setState]=useState<{key:string;quotes:ReadonlyMap<number,MarketQuote>;status:Status}>({key:'',quotes:new Map(),status:'idle'}),[version,refresh]=useState(0);
 const running=useRef(false),nextAllowed=useRef(0);
 const ids=useMemo(()=>key.split(',').filter(Boolean).map(Number),[key]);
 const fallback=useMemo(()=>market.retained(ids),[market,ids,state]);
 useEffect(()=>{if(!enabled||!key)return;
 const ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 const schedule=(delay:number)=>{if(timer!==undefined)clearTimeout(timer);nextAllowed.current=Date.now()+delay;timer=setTimeout(()=>{if(!document.hidden)void load();},delay);};
 const load=async()=>{if(ctrl.signal.aborted||running.current)return;running.current=true;const retained=market.retained(ids);
 setState(old=>({key,quotes:retained,status:retained.size?(old.key===key&&old.status==='ready'?'ready':'partial'):'loading'}));
 try{const result=await market.partialBatch(ids,ctrl.signal);if(ctrl.signal.aborted)return;const q=market.retained(ids);setState({key,quotes:q,status:result.missing.length?(q.size?'partial':'error'):'ready'});schedule(market.refreshDelay(result.quotes,result.missing.length));}
 catch{if(!ctrl.signal.aborted){const q=market.retained(ids);setState({key,quotes:q,status:q.size?'partial':'error'});schedule(market.refreshDelay(market.cached(ids),ids.length));}}
 finally{if(!ctrl.signal.aborted)running.current=false;}
 };
 const visible=()=>{if(!document.hidden&&Date.now()>=nextAllowed.current)void load();};
 running.current=false;nextAllowed.current=0;document.addEventListener('visibilitychange',visible);if(!document.hidden)void load();
 return()=>{ctrl.abort();running.current=false;if(timer!==undefined)clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
 },[market,key,enabled,version,ids]);
 const quotes=enabled?(state.key===key?state.quotes:fallback):empty;
 const stale=[...quotes.values()].some(q=>q.expiresAt<=Date.now());
 const status:Status=!enabled||!key?'idle':stale?'stale':state.key===key?state.status:quotes.size?'partial':'loading';
 return {quotes,status,stale,refresh:()=>{if(!running.current&&Date.now()>=nextAllowed.current)refresh(x=>x+1);}};
}
