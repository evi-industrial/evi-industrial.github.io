import {useEffect,useState} from 'react';
import {ICE_YIELD_MIN,ICE_YIELD_MAX,normalizeIceYieldPpm,parseIceYield} from './ice-yield.ts';
const format=(p:number|undefined)=>p===undefined?'':(normalizeIceYieldPpm(p)/10000).toFixed(1);
export function IceYieldField({id,label,placeholder,ppm,onCommit}:{id?:string;label:string;placeholder:string;ppm?:number;onCommit:(ppm:number|undefined)=>void}){
 const [draft,setDraft]=useState(()=>format(ppm));
 useEffect(()=>setDraft(format(ppm)),[ppm]);
 const commit=(raw:string)=>{try{const value=parseIceYield(raw);setDraft(format(value));onCommit(value);}catch{setDraft(format(ppm));}};
 const step=(direction:number)=>{const n=Number(draft);const next=Math.max(ICE_YIELD_MIN,Math.min(ICE_YIELD_MAX,Math.round(((Number.isFinite(n)?n:0)+direction*0.1)*10)/10));setDraft(next.toFixed(1));onCommit(Math.round(next*10000));};
 return <input id={id} type="text" role="spinbutton" inputMode="decimal" aria-label={label} aria-valuemin={ICE_YIELD_MIN} aria-valuemax={ICE_YIELD_MAX} aria-valuenow={draft!==''&&Number.isFinite(Number(draft))?Number(draft):undefined} placeholder={placeholder} value={draft}
 onChange={e=>{const raw=e.target.value;if(!/^\d*(?:\.\d{0,1})?$/.test(raw))return;setDraft(Number(raw)>ICE_YIELD_MAX?ICE_YIELD_MAX.toFixed(1):raw);}}
 onBlur={()=>commit(draft)} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}else if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/>;
}
