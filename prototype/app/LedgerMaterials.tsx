import {TableViewport} from './TableViewport.tsx';
import type {AccountingLine,PurchasedLot} from '../accounting.ts';
import type {Requirement} from '../engine.ts';
import {exactISK} from '../interactions.ts';
import {Item,Value} from './components.tsx';
const kinds=['owned','recorded','pending'] as const;
type Kind=typeof kinds[number];
type MaterialCost={id:number;name:string;cost:Partial<Record<Kind,bigint>>;unknown:Set<Kind>};
export function groupMaterialCosts(rows:readonly Requirement[],lots:readonly PurchasedLot[],lines:readonly AccountingLine[]){
 const entries=new Map<number,MaterialCost>(rows.map(r=>[r.id,{id:r.id,name:r.name,cost:{},unknown:new Set<Kind>()}]));
 const lotIds=new Map(lots.map(l=>[l.id,l.typeId]));
 for(const line of lines){if(line.kind==='expense')continue;
  const id=line.kind==='recorded'?lotIds.get(line.key.slice(4)):Number(line.key.slice(line.kind.length+1));
  const entry=id===undefined?undefined:entries.get(id);
  if(!entry)throw Error('Material cost without matching item');
  entry.cost[line.kind]=(entry.cost[line.kind]??0n)+line.amount;
 }
 for(const row of rows){const e=entries.get(row.id)!;if(row.available===null||row.remaining===null){e.unknown.add('owned');e.unknown.add('pending');continue;}const recorded=lots.filter(l=>l.typeId===row.id).reduce((n,l)=>n+l.quantity,0);if(row.available>recorded&&e.cost.owned===undefined)e.unknown.add('owned');if(row.remaining>0&&e.cost.pending===undefined)e.unknown.add('pending');}
 const materials=[...entries.values()].filter(e=>Object.keys(e.cost).length||e.unknown.size);
 return {materials,columns:kinds.filter(k=>materials.some(e=>e.cost[k]!==undefined||e.unknown.has(k)))};
}
const display=(n:bigint)=>{const raw=exactISK(n);const [whole,decimal]=raw.split('.');return whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+decimal;};
export function LedgerMaterials({rows,lots,lines,copy,t}:{rows:readonly Requirement[];lots:readonly PurchasedLot[];lines:readonly AccountingLine[];copy:(s:string)=>void;t:(es:string,en:string)=>string}){
 const {materials,columns}=groupMaterialCosts(rows,lots,lines);
 if(!materials.length)return null;
 const title=(k:Kind)=>k==='owned'?t('Material propio','Owned material'):k==='recorded'?t('Compra registrada','Recorded purchase'):t('Compra pendiente','Remaining purchase');
 return <div className="material-block ledger-materials"><div className="material-block-head"><h3>{t('Costos de Materiales','Material Costs')}</h3></div><TableViewport className="table-wrap" label={t("Desplazar tabla","Scroll table")}><table><thead><tr><th>{t('Material','Material')}</th>{columns.map(k=><th key={k}>{title(k)}</th>)}</tr></thead><tbody>{materials.map(m=><tr key={m.id}><td><Item id={m.id} name={m.name} copy={copy}/></td>{columns.map(k=><td key={k}>{m.unknown.has(k)?<span className="empty-value" title={t('Precio o inventario pendiente','Price or inventory pending')}>{t('Pendiente','Pending')}</span>:m.cost[k]===undefined?<span className="empty-value">—</span>:<Value raw={exactISK(m.cost[k]!)} display={display(m.cost[k]!)} copy={copy}/>}</td>)}</tr>)}</tbody><tfoot><tr><th>{t('Total materiales','Material total')} (ISK)</th>{columns.map(k=>{const n=materials.reduce((sum,m)=>sum+(m.cost[k]??0n),0n);return <td key={k}>{materials.some(m=>m.unknown.has(k))?<span className="empty-value">{t('Pendiente','Pending')}</span>:<Value raw={exactISK(n)} display={display(n)} copy={copy}/>}</td>;})}</tr></tfoot></table></TableViewport></div>;
}
