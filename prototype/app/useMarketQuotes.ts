import {useEffect,useMemo,useRef,useState} from 'react';
import type {JitaMarket,MarketQuote} from '../market.ts';
type Status='idle'|'loading'|'ready'|'partial'|'error'|'stale';
// Session snapshot: expiry authorizes the next explicit read; it does not initiate one.
export function useMarketQuotes(market:JitaMarket,key:string,enabled:boolean,externalVersion=0){
 const empty=useMemo(()=>new Map<number,MarketQuote>(),[]);
 const [state,setState]=useState<{key:string;quotes:ReadonlyMap<number,MarketQuote>;status:Status}>({key:'',quotes:empty,status:'idle'}),[version,refresh]=useState(0);
 const running=useRef(false),attempted=useRef(new Set<number>()),previousVersion=useRef('0:0'),snapshot=useRef(new Map<number,MarketQuote>());
 const ids=useMemo(()=>key.split(',').filter(Boolean).map(Number),[key]);
 useEffect(()=>{if(!enabled||!key)return;
 const ctrl=new AbortController(),revision=version+':'+externalVersion,explicit=revision!==previousVersion.current;previousVersion.current=revision;
 const requested=explicit?ids:ids.filter(id=>!attempted.current.has(id));
 const retained=()=>new Map(ids.flatMap(id=>{const q=snapshot.current.get(id);return q?[[id,q] as const]:[];}));
 const publish=()=>{const q=retained();setState({key,quotes:q,status:q.size===ids.length?([...q.values()].some(v=>v.expiresAt<=Date.now())?'stale':'ready'):q.size?'partial':'error'});};
 if(!requested.length){publish();return;}
 running.current=true;
 setState(old=>({key,quotes:retained(),status:old.key===key&&old.quotes.size?old.status:'loading'}));
 void (async()=>{try{await market.partialBatch(requested,ctrl.signal);}catch{}finally{if(!ctrl.signal.aborted){for(const id of requested)attempted.current.add(id);for(const [id,q] of market.retained(requested))snapshot.current.set(id,q);publish();running.current=false;}}})();
 return()=>{ctrl.abort();running.current=false;};
 },[market,key,enabled,version,externalVersion,ids]);
 const quotes=enabled?(state.key===key?state.quotes:empty):empty;
 return {quotes,status:!enabled||!key?'idle' as Status:state.key===key?state.status:'loading' as Status,stale:state.status==='stale',refresh:()=>{if(!running.current)refresh(x=>x+1);}};
}
