import {useEffect,useRef,useState} from 'react';
type Notice={key:string;id:string;label:string;description:string};
type T=(es:string,en:string)=>string;
export function Notifications({notices,onView,t}:{notices:readonly Notice[];onView:(id:string)=>void;t:T}){
 const [read,setRead]=useState<string[]>([]);
 const details=useRef<HTMLDetailsElement>(null);
 const activeKeys=notices.map(n=>n.key).sort().join('|');
 // Resolved conditions leave the list. A condition that later recurs is unread again.
 useEffect(()=>{const active=new Set(activeKeys?activeKeys.split('|'):[]);setRead(previous=>{const next=previous.filter(k=>active.has(k));return next.length===previous.length?previous:next;});},[activeKeys]);
 const unread=notices.filter(n=>!read.includes(n.key)).length;
 const title=t('Notificaciones','Notifications');
 const markRead=(keys:readonly string[])=>setRead(old=>[...new Set([...old,...keys])]);
 return <details ref={details} className="data-status" onToggle={e=>{if(e.currentTarget.open)markRead(notices.map(n=>n.key));}}><summary aria-label={title} title={unread?title+' ('+unread+')':title}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{unread>0&&<span className="notification-count" aria-label={t('Sin leer: ','Unread: ')+unread}>{unread>99?'99+':unread}</span>}</summary><div className="data-status-panel"><h3>{title}</h3>{notices.length?notices.map(n=><div key={n.key} className="data-status-entry"><div><strong>{n.label}</strong><small>{n.description}</small></div><button type="button" onClick={()=>{markRead([n.key]);if(details.current)details.current.open=false;onView(n.id);}}>{t('Ver','View')}</button></div>):<p className="notification-empty">{t('No hay notificaciones','No notifications')}</p>}</div></details>;
}
