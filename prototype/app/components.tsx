import {useRef,useEffect,useState,useLayoutEffect} from 'react';
import type {ReactNode,InputHTMLAttributes,MouseEvent} from 'react';
import {exactISK,parseISK} from '../interactions.ts';
import {formatNumber,formatDisplay,editNumber,caretAfterGrouping} from './number-format.ts';
type CopyPoint={x:number;y:number};
function copyPoint(e:MouseEvent<HTMLButtonElement>):CopyPoint{const r=e.currentTarget.getBoundingClientRect();return e.detail===0?{x:r.right,y:r.top+r.height/2}:{x:e.clientX,y:e.clientY};}
export function Value({display,raw,copy,children}:{display?:string;raw:string;copy:(s:string,point?:CopyPoint)=>void;children?:ReactNode}){
  return <button type="button" className="value" title={raw} onClick={e=>copy(raw,copyPoint(e))}>{children??formatDisplay(display??raw)}</button>;
}
type NumberFieldProps=Omit<InputHTMLAttributes<HTMLInputElement>,'type'|'value'|'onChange'|'inputMode'> & {value:string|number;onRawChange:(v:string)=>void;decimals?:number;minFraction?:number};
export function NumberField({value,onRawChange,decimals=0,minFraction=0,onFocus,onBlur,...props}:NumberFieldProps){
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(String(value));
 const input=useRef<HTMLInputElement>(null),caret=useRef<number|null>(null);
 const display=formatNumber(editing?draft:value,editing?0:minFraction);
 useLayoutEffect(()=>{if(caret.current!==null&&input.current){input.current.setSelectionRange(caret.current,caret.current);caret.current=null;}});
 return <input {...props} ref={input} type="text" inputMode={decimals?'decimal':'numeric'} value={display}
 onFocus={e=>{setDraft(formatNumber(value,minFraction).replace(/,/g,''));setEditing(true);onFocus?.(e);}}
 onBlur={e=>{if(draft!==''&&Number.isFinite(Number(draft))){let n=Number(draft);if(props.min!==undefined)n=Math.max(n,Number(props.min));if(props.max!==undefined)n=Math.min(n,Number(props.max));if(props.step!==undefined&&Number(props.step)>0){const base=Number(props.min??0);const step=Number(props.step);n=base+Math.round((n-base)/step)*step;if(props.max!==undefined)n=Math.min(n,Number(props.max));}if(n!==Number(draft))onRawChange(String(n));}setEditing(false);onBlur?.(e);}}
 onChange={e=>{let raw=editNumber(e.target.value,decimals);if(raw===null)return;
 if(raw!==''&&props.max!==undefined&&Number(raw)>Number(props.max))raw=String(props.max);
 const significant=e.target.value.slice(0,e.target.selectionStart??e.target.value.length).replace(/,/g,'').length;
 caret.current=caretAfterGrouping(formatNumber(raw),significant);setDraft(raw);onRawChange(raw);}}/>;
}
export function PercentField(props:NumberFieldProps){return <span className="percent-control"><NumberField {...props}/><span aria-hidden="true">%</span></span>;}
export function ItemIcon({id,size=26,blueprint=false}:{id:number;size?:number;blueprint?:boolean}){
  const [attempt,setAttempt]=useState(0);useEffect(()=>setAttempt(0),[id,blueprint]);
  return attempt>=(blueprint?2:1)?<span className="item-fallback" role="img" aria-label="Icon unavailable" style={{width:size,height:size}}>{blueprint?'▤':'◇'}</span>:<img alt="" data-item-icon={id} width={size} height={size} src={`https://images.evetech.net/types/${id}/${blueprint&&attempt===0?'bp':'icon'}?size=${size>32?64:32}`} onError={()=>setAttempt(n=>n+1)}/>;
}
export function Item({id,name,size=26,blueprint=false,copy}:{id:number;name:string;size?:number;blueprint?:boolean;copy:(s:string,point?:CopyPoint)=>void}){
  return <Value raw={name} copy={copy}><span className="item" data-type-id={id}><ItemIcon id={id} size={size} blueprint={blueprint}/><span>{name}</span></span></Value>;
}
export function Price({value,manual,copy,save,restore,t,externalRestore=false,display}:{value:bigint|null;manual:boolean;copy:(s:string,point?:CopyPoint)=>void;save:(s:string)=>void;restore:()=>void;t:(es:string,en:string)=>string;externalRestore?:boolean;display?:string}){
 const [edit,setEdit]=useState(false),[draft,setDraft]=useState('');
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),input=useRef<HTMLInputElement>(null),priceCaret=useRef<number|null>(null),trigger=useRef<HTMLButtonElement>(null),settled=useRef(false);
 const cancelTimer=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;};
 useEffect(()=>()=>cancelTimer(),[]);useEffect(()=>{cancelTimer();},[value]);
 useEffect(()=>{if(edit){input.current?.focus();input.current?.select();}},[edit]);
 useLayoutEffect(()=>{if(priceCaret.current!==null&&input.current){input.current.setSelectionRange(priceCaret.current,priceCaret.current);priceCaret.current=null;}});
 const start=()=>{cancelTimer();settled.current=false;setDraft(value===null?'':exactISK(value));setEdit(true);};
 const finish=(commit:boolean,focus=false)=>{if(settled.current)return;settled.current=true;if(commit){try{const next=parseISK(draft);if(next!==value)save(exactISK(next));}catch{/* Invalid/empty input preserves the previous value. */}}setEdit(false);if(focus)requestAnimationFrame(()=>trigger.current?.focus());};
 if(edit)return <span className="price-editor"><input ref={input} aria-label={t('Precio manual','Manual price')} title={t('Se guarda al salir. Escape cancela.','Saves on blur. Escape cancels.')} value={formatNumber(draft)} inputMode="decimal" onChange={e=>{const raw=editNumber(e.target.value,2);if(raw===null)return;priceCaret.current=caretAfterGrouping(formatNumber(raw),e.target.value.slice(0,e.target.selectionStart??e.target.value.length).replace(/,/g,'').length);setDraft(raw);}} onBlur={()=>finish(true)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();finish(false,true);}else if(e.key==='Enter'){e.preventDefault();finish(true,true);}}}/></span>;
 return <span className="price"><button ref={trigger} type="button" className="value" title={value===null?t('Sin cotización; 0 provisional, doble clic o F2: editar','No quote; provisional 0, double click or F2: edit'):exactISK(value)} aria-description={t('Clic: copiar · Doble clic o F2: editar','Click: copy · Double click or F2: edit')} onClick={e=>{cancelTimer();if(value===null){if(e.detail===0)start();return;}const point=copyPoint(e);if(e.detail===0)copy(exactISK(value),point);else if(e.detail===1)timer.current=setTimeout(()=>{timer.current=null;copy(exactISK(value),point);},320);}} onDoubleClick={start} onKeyDown={e=>{if(e.key==='F2'){e.preventDefault();start();}}}>{display??(value===null?'0.00*':formatNumber(exactISK(value),2))}</button>{!externalRestore&&<button type="button" className="quiet restore-price" disabled={!manual} aria-label={t('Restaurar','Restore')} title={t('Restaurar precio de referencia','Restore reference price')} onClick={restore}>↺</button>}</span>;
}

export function TableAction({kind,label,title,disabled=false,onClick}:{kind:'copy'|'reset'|'remove'|'report'|'new'|'plus';label:string;title?:string;disabled?:boolean;onClick:()=>void}){return <button type="button" className={'table-action action-'+kind} aria-label={label} title={title??label} disabled={disabled} onClick={onClick}><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{kind==='copy'?<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>:kind==='report'?<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 9h6M9 13h6M9 17h6"/></>:kind==='plus'?<path d="M12 5v14M5 12h14"/>:kind==='new'?<><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M13 3v5h5M13 3l5 5M12 11v6m-3-3h6"/></>:kind==='reset'?<><path d="M3 11a9 9 0 1 1 3 7M3 4v7h7"/></>:<path d="m6 6 12 12M18 6 6 18"/>}</svg></button>}
