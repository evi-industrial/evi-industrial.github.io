import {useState} from 'react';
import type {CurrentCatalog} from '../current-catalog.ts';
import type {SavedPlan} from './workspace.ts';
import {prepareLegacyImport} from './legacy-import.ts';
import {Item,Value} from './components.tsx';
type T=(es:string,en:string)=>string;
export function LegacyImportPanel({catalog,plans,apply,t,copy}:{catalog:CurrentCatalog;plans:readonly SavedPlan[];apply:(p:SavedPlan[])=>void;t:T;copy:(s:string)=>void}){
 const [preview,setPreview]=useState<ReturnType<typeof prepareLegacyImport>|null>(null),[error,setError]=useState(false);
 const scan=()=>{try{setPreview(prepareLegacyImport(localStorage,catalog,plans,Date.now()));setError(false);}catch{setError(true);}};
 return <section><div className="heading"><h2>{t('Planes de la versión anterior','Previous version plans')}</h2><button onClick={scan}>{t('Revisar planes','Review plans')}</button></div><p>{t('Importa solo el producto, runs y ME/TE cuando se identifica el plano sin ambigüedad. Los datos originales se conservan. Los precios, inventarios, compras, historiales y sesiones todavía no se migran.','Import only product, runs and ME/TE when the blueprint is unambiguous. Original data stays intact. Prices, inventory, purchases, history and sessions are not migrated yet.')}</p>{error&&<p role="alert">{t('No se pudieron leer los planes anteriores.','Could not read previous plans.')}</p>}{preview&&<><p>{t('Planes nuevos recuperables','Recoverable new plans')}: <Value raw={String(preview.plans.length)} copy={copy}/></p>{preview.plans.map(p=>{const r=catalog.recipes.get(p.draft.recipeKey!)!;return <div className="plan-entry" key={p.id}><div><Value raw={p.name} copy={copy}/><Item id={r.id} name={r.name} copy={copy}/></div><Value raw={String(p.draft.runs)} copy={copy}/></div>;})}{preview.issues.length>0&&<details><summary>{t('Datos pendientes de revisar','Data requiring review')}</summary>{preview.issues.map((s,i)=><p key={i}>{s}</p>)}</details>}<button disabled={!preview.plans.length} onClick={()=>{apply(preview.plans);setPreview(null);}}>{t('Importar borradores','Import drafts')}</button></>}</section>;
}
