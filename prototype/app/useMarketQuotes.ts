import {useEffect,useState} from 'react';
import type {JitaMarket,MarketQuote} from '../market.ts';
type Status='idle'|'loading'|'ready'|'partial'|'error';
// Shared by Design/Dashboard and PI, with per-type results and an automatic recovery path.
export function useMarketQuotes(market:JitaMarket,key:string,enabled:boolean){
 const [quotes,setQuotes]=useState<ReadonlyMap<number,MarketQuote>>(new Map()),[status,setStatus]=useState<Status>('idle'),[version,refresh]=useState(0);
 useEffect(()=>{if(!enabled||!key){setQuotes(new Map());setStatus('idle');return;}
 const ids=key.split(',').filter(Boolean).map(Number),ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 setQuotes(market.cached(ids));setStatus('loading');
 const schedule=(q:ReadonlyMap<number,MarketQuote>,missing:number)=>{timer=setTimeout(()=>refresh(x=>x+1),market.refreshDelay(q,missing));};
 void market.partialBatch(ids,ctrl.signal,q=>{if(!ctrl.signal.aborted)setQuotes(old=>new Map([...old,[q.id,q]]));}).then(({quotes:q,missing})=>{if(ctrl.signal.aborted)return;setQuotes(q);setStatus(missing.length?(q.size?'partial':'error'):'ready');schedule(q,missing.length);}).catch(()=>{if(ctrl.signal.aborted)return;const q=market.cached(ids);setQuotes(q);setStatus(q.size?'partial':'error');schedule(q,ids.length);});
 return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);};
 },[market,key,enabled,version]);
 return {quotes,status,refresh:()=>refresh(x=>x+1)};
}
