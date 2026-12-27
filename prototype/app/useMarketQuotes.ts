import {useEffect,useMemo,useRef,useState} from 'react';
import type {JitaMarket,MarketQuote} from '../market.ts';
const priceReuseMs=15*60*1000;
type Status='idle'|'loading'|'ready'|'partial'|'error'|'stale';
const statusFor=(quotes:ReadonlyMap<number,MarketQuote>,size:number):Status=>[...quotes.values()].some(q=>q.expiresAt<=Date.now())?'stale':quotes.size===size?'ready':quotes.size?'partial':'error';
// Hydrate public prices synchronously; publish completed item revisions in small batches.
// Expiry authorizes the next explicit read, not an automatic polling loop.
export function useMarketQuotes(market:JitaMarket,key:string,enabled:boolean,externalVersion=0){
 const empty=useMemo(()=>new Map<number,MarketQuote>(),[]);
 const ids=useMemo(()=>key.split(',').filter(Boolean).map(Number),[key]);
 const cached=useMemo(()=>enabled?market.retained(ids):empty,[market,ids,enabled,empty]);
 const [state,setState]=useState<{key:string;quotes:ReadonlyMap<number,MarketQuote>;status:Status}>({key:'',quotes:empty,status:'idle'}),[version,refresh]=useState(0);
 const running=useRef(false),attempted=useRef(new Set<number>()),previousVersion=useRef('0:0');
 useEffect(()=>{if(!enabled||!key)return;
  const ctrl=new AbortController(),revision=version+':'+externalVersion,explicit=revision!==previousVersion.current;previousVersion.current=revision;
  const snapshot=market.retained(ids);
  const requested=explicit?ids:ids.filter(id=>!attempted.current.has(id)&&(!snapshot.has(id)||Date.now()-snapshot.get(id)!.observedAt>=priceReuseMs));let timer:ReturnType<typeof setTimeout>|undefined;
  const publish=(finished:boolean)=>{if(ctrl.signal.aborted)return;const q=new Map(snapshot);setState({key,quotes:q,status:finished?statusFor(q,ids.length):q.size&&[...q.values()].some(v=>v.expiresAt<=Date.now())?'stale':'loading'});};
  if(!requested.length){publish(true);return;}
  if(requested.every(id=>{const q=snapshot.get(id);return q&&q.expiresAt>Date.now();})){requested.forEach(id=>attempted.current.add(id));publish(true);return;}
  running.current=true;publish(false);
  const onQuote=(q:MarketQuote)=>{if(ctrl.signal.aborted)return;snapshot.set(q.id,q);if(timer===undefined)timer=setTimeout(()=>{timer=undefined;publish(false);},80);};
  void (async()=>{try{await market.partialBatch(requested,ctrl.signal,onQuote);}catch{}finally{if(timer!==undefined)clearTimeout(timer);if(!ctrl.signal.aborted){for(const id of requested)attempted.current.add(id);for(const [id,q] of market.retained(requested))snapshot.set(id,q);publish(true);running.current=false;}}})();
  return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);running.current=false;};
 },[market,key,enabled,version,externalVersion,ids]);
 const quotes=enabled?(state.key===key?state.quotes:cached):empty;
 const status=!enabled||!key?'idle':state.key===key?state.status:cached.size===ids.length||[...cached.values()].some(q=>q.expiresAt<=Date.now())?statusFor(cached,ids.length):'loading';
 return {quotes,status:status as Status,stale:status==='stale',refresh:()=>{if(!running.current)refresh(x=>x+1);}};
}
