import {useRef,useEffect,useState} from 'react';
import type {ReactNode} from 'react';
import {exactISK,parseISK} from '../interactions.ts';
export function Value({display,raw,copy,children}:{display?:string;raw:string;copy:(s:string)=>void;children?:ReactNode}){
  return <button type="button" className="value" title="Clic para copiar / Click to copy" onClick={()=>copy(raw)}>{children??display??raw}</button>;
}
export function ItemIcon({id,size=26,blueprint=false}:{id:number;size?:number;blueprint?:boolean}){
  const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[id,blueprint]);
  return failed?<span className="item-fallback" role="img" aria-label="Icon unavailable" style={{width:size,height:size}}/>:<img alt="" data-item-icon={id} width={size} height={size} src={`https://images.evetech.net/types/${id}/${blueprint?'bp':'icon'}?size=${size>32?64:32}`} onError={()=>setFailed(true)}/>;
}
export function Item({id,name,size=26,blueprint=false,copy}:{id:number;name:string;size?:number;blueprint?:boolean;copy:(s:string)=>void}){
  return <Value raw={name} copy={copy}><span className="item" data-type-id={id}><ItemIcon id={id} size={size} blueprint={blueprint}/><span>{name}</span></span></Value>;
}
export function Price({value,manual,copy,save,restore,t}:{value:bigint|null;manual:boolean;copy:(s:string)=>void;save:(s:string)=>void;restore:()=>void;t:(es:string,en:string)=>string}){
  const [edit,setEdit]=useState(false),[draft,setDraft]=useState(''),[error,setError]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const input=useRef<HTMLInputElement>(null);const trigger=useRef<HTMLButtonElement>(null);
  const cancelTimer=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;};
  useEffect(()=>()=>cancelTimer(),[]);useEffect(()=>{cancelTimer();},[value]);
  useEffect(()=>{if(edit){input.current?.focus();input.current?.select();}},[edit]);
  const start=()=>{cancelTimer();setDraft(value===null?'':exactISK(value));setError(false);setEdit(true);};
  const finish=()=>{setEdit(false);setError(false);requestAnimationFrame(()=>trigger.current?.focus());};
  const submit=()=>{try{parseISK(draft);save(draft.trim());finish();}catch{setError(true);input.current?.focus();}};
  if(edit)return <form className="price-editor" onSubmit={e=>{e.preventDefault();submit();}}><input ref={input} aria-label={t('Precio manual','Manual price')} aria-invalid={error} value={draft} inputMode="decimal" onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();finish();}}}/><button type="submit">{t('Guardar','Save')}</button>{error&&<small role="alert">{t('Precio inválido','Invalid price')}</small>}</form>;
  return <span className="price"><button ref={trigger} type="button" className="value" title={t('Clic: copiar · Doble clic o F2: editar','Click: copy · Double click or F2: edit')} onClick={e=>{cancelTimer();if(value===null){if(e.detail===0)start();return;}if(e.detail===0)copy(exactISK(value));else if(e.detail===1)timer.current=setTimeout(()=>{timer.current=null;copy(exactISK(value));},320);}} onDoubleClick={start} onKeyDown={e=>{if(e.key==='F2'){e.preventDefault();start();}}}>{value===null?'—':exactISK(value)}</button>{manual&&<button type="button" className="quiet" onClick={restore}>{t('Restaurar','Restore')}</button>}</span>;
}
