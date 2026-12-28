import {useLayoutEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
export function TableViewport({children,className='table-wrap',label}:{children:ReactNode;className?:string;label:string}){
 const ref=useRef<HTMLDivElement>(null),[overflow,setOverflow]=useState(false);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;const table=el.querySelector(':scope > table');
  const check=()=>{const next=el.clientWidth>0&&el.scrollWidth>el.clientWidth+1;setOverflow(old=>old===next?old:next);};
  check();const observer=new ResizeObserver(check);observer.observe(el);if(table)observer.observe(table);return()=>observer.disconnect();
 },[]);
 return <div ref={ref} className={className+' eim-table-viewport'} data-overflow={overflow?'true':undefined} role={overflow?'region':undefined} aria-label={overflow?label:undefined} tabIndex={overflow?0:undefined} onKeyDown={e=>{if(e.target!==e.currentTarget||!overflow)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key==='Home'||e.key==='End'){e.preventDefault();const el=e.currentTarget;el.scrollLeft=e.key==='Home'?0:e.key==='End'?el.scrollWidth:el.scrollLeft+(e.key==='ArrowRight'?100:-100);}}}>{overflow&&<span className="table-scroll-hint" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 8h12M5 5 2 8l3 3m6-6 3 3-3 3"/></svg>{label}</span>}{children}</div>;
}
