import type {ColonyObservation} from '../colony-monitor.ts';
type T=(es:string,en:string)=>string;
export function observationFreshness(values:readonly (ColonyObservation|null|undefined)[],now:number,t:T,failed=false,manual=false){
 const known=values.filter((v):v is ColonyObservation=>!!v),oldest=known.length?Math.min(...known.map(v=>v.observedAt)):null;
 const unavailable=failed||values.some(v=>v===null),expired=known.some(v=>v.expiresAt<=now),partial=known.length<values.length,aged=oldest!==null&&now-oldest>=7200000;
 const label=manual?t('Perfil manual','Manual profile'):unavailable?t('Datos no disponibles','Data unavailable'):expired?t('Datos vencidos','Data expired'):!known.length?t('Sin datos confirmados','No confirmed data'):partial?t('Datos parciales','Partial data'):aged?t('Actualización pendiente','Refresh needed'):t('Datos recientes','Recent data');
 const state=manual?'neutral':unavailable||expired?'red':!known.length?'neutral':partial||aged?'orange':'green';
 return {state,label,description:label+(oldest===null?'':' · '+t('Consultado','Retrieved')+': '+new Date(oldest).toLocaleString())};
}
export function FreshnessDot({status,note}:{status:ReturnType<typeof observationFreshness>;note?:string}){const label=status.description+(note?' · '+note:'');return <span className={'pi-freshness pi-freshness-'+status.state} role="img" aria-label={label} title={label}/>;}
