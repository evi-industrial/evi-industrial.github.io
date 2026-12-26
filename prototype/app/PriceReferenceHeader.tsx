import type {Reference} from '../market.ts';
export type PriceHeaderProps={side:Reference;live:boolean;onToggle:()=>void;t:(es:string,en:string)=>string};
export function PriceReferenceHeader({side,live,onToggle,t}:PriceHeaderProps){
 const label=side==='jita-buy'?'Jita Buy':side==='jita-sell'?'Jita Sell':side==='fiko-split'?'Fiko Split':'Jita Split';
 if(!live)return <span title={t('Precios de demostración, no cotizaciones de Jita.','Demo prices, not Jita quotes.')}>{t('Precio U','Unit Price')}</span>;
 const next=side==='jita-buy'?'Jita Sell':'Jita Buy';
 return <button type="button" className="price-reference-toggle" title={t('Cambiar referencia de compra a ','Change purchase reference to ')+next+'. '+t('Actualiza los costos del plan. Conserva precios manuales.','Updates plan costs. Keeps manual prices.')} aria-label={label+' — '+t('Cambiar a ','Switch to ')+next} onClick={onToggle}>{label}<svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h10l-2-2m2 8H3l2 2"/></svg></button>;
}
