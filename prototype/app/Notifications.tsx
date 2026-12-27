import {useEffect,useRef,useState} from 'react';
type Notice={key:string;id:string;label:string;description:string;detail?:string};
type T=(es:string,en:string)=>string;
type NoticeState={read:string[];dismissed:string[]};
export function Notifications({notices,onView,t,refreshing=false}:{notices:readonly Notice[];onView:(id:string)=>void;t:T;refreshing?:boolean}){
 const [state,setState]=useState<NoticeState>({read:[],dismissed:[]});
 const [open,setOpen]=useState(false);
 const details=useRef<HTMLDetailsElement>(null),trigger=useRef<HTMLElement>(null);
 const activeKeys=JSON.stringify(notices.map(n=>n.key).sort());
 // Clear suppresses the current occurrence, not the underlying condition or a future recurrence.
 useEffect(()=>{if(refreshing)return;const active=new Set<string>(JSON.parse(activeKeys));setState(old=>{const read=old.read.filter(k=>active.has(k)),dismissed=old.dismissed.filter(k=>active.has(k));return read.length===old.read.length&&dismissed.length===old.dismissed.length?old:{read,dismissed};});},[activeKeys,refreshing]);
 useEffect(()=>{const outside=(e:PointerEvent)=>{const d=details.current;if(d?.open&&e.target instanceof Node&&!d.contains(e.target))setOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&details.current?.open){e.preventDefault();e.stopPropagation();setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape,true);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape,true);};},[]);
 const visible=notices.filter(n=>!state.dismissed.includes(n.key));
 const visibleKeys=JSON.stringify(visible.map(n=>n.key).sort());
 const unread=visible.filter(n=>!state.read.includes(n.key)).length;
 const title=t('Notificaciones','Notifications');
 const markRead=(keys:readonly string[])=>setState(old=>{const read=[...new Set([...old.read,...keys])];return read.length===old.read.length?old:{...old,read};});
 useEffect(()=>{if(open)markRead(JSON.parse(visibleKeys));},[open,visibleKeys]);
 const clear=()=>setState(old=>({...old,dismissed:[...new Set([...old.dismissed,...visible.map(n=>n.key)])],read:[...new Set([...old.read,...visible.map(n=>n.key)])]}));
 return <details ref={details} className="data-status" open={open}><summary onClick={e=>{e.preventDefault();setOpen(v=>!v);}} ref={trigger} aria-label={title} title={unread?title+' ('+unread+')':title}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 9a7 7 0 0 1 14 0v3.7c0 1.8.8 3 2 4.3H3c1.2-1.3 2-2.5 2-4.3zM9.5 20a2.8 2.8 0 0 0 5 0"/></svg>{unread>0&&<span className="notification-count" aria-label={t('Sin leer: ','Unread: ')+unread}>{unread>99?'99+':unread}</span>}</summary><div className="data-status-panel"><div className="notification-heading"><h3>{title}</h3><button className="notification-clear" type="button" disabled={!visible.length} onClick={clear}>{t('Limpiar','Clear')}</button></div>{visible.length?visible.map(n=><div key={n.key} className="data-status-entry"><div><strong>{n.label}</strong><small>{n.description}</small>{n.detail&&<small className={n.key==='calculation'?'calculation-detail':'notice-detail'}>{n.detail}</small>}</div><button type="button" onClick={()=>{markRead([n.key]);setOpen(false);onView(n.id);}}>{t('Ver','View')}</button></div>):<p className="notification-empty">{t('No hay notificaciones','No notifications')}</p>}</div></details>;
}
