import {useState} from 'react';
import {TableAction} from './components.tsx';
type T=(es:string,en:string)=>string;
export function StationLookup({enabled,canSearch,searching,outcome,search,authorize,loginPending,t}:{enabled:boolean;canSearch:boolean;searching:boolean;outcome:'idle'|'found'|'empty'|'error'|'partial';search:(q:string)=>Promise<void>;authorize:()=>void;loginPending:boolean;t:T}){
 const [query,setQuery]=useState('');
 if(!enabled)return null;
 const valid=/^[1-9]\d{7,15}$/.test(query.trim())||canSearch&&query.trim().length>=3;
 return <section className="material-block station-lookup"><div className="material-block-head"><h3>{t('Buscar Estaciones','Find Stations')}</h3></div><form className="station-lookup-controls" onSubmit={e=>{e.preventDefault();if(valid&&!searching)void search(query);}}><input aria-label={t('Nombre o ID de estación','Station name or ID')} value={query} maxLength={100} placeholder={canSearch?t('Nombre, sistema o ID','Name, system or ID'):t('ID de estación','Station ID')} onChange={e=>setQuery(e.target.value)}/><button type="submit" disabled={!valid||searching}>{searching?t('Buscando…','Searching…'):t('Buscar','Search')}</button>{!canSearch&&<button type="button" disabled={loginPending} onClick={authorize}>{t('Autorizar Búsqueda','Authorize Search')}</button>}</form>{outcome!=='idle'&&<p role="status" className="facility-note">{outcome==='found'?t('Estaciones añadidas al selector.','Stations added to the selector.'):outcome==='partial'?t('Resultados parciales; refina el nombre o ID.','Partial results; refine the name or ID.'):outcome==='empty'?t('Sin resultados accesibles.','No accessible results.'):t('No se pudo consultar la estación o falta acceso.','Station lookup failed or access is missing.')}</p>}</section>;
}
