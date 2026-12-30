import type {Reference} from '../market.ts';
export type PriceHeaderProps={side:Reference;live:boolean;onToggle?:()=>void;t:(es:string,en:string)=>string};
export function PriceReferenceHeader({side,live,onToggle,t}:PriceHeaderProps){
 const label=side==='jita-buy'?'Jita Buy':side==='jita-sell'?'Jita Sell':side==='fiko-split'?'Fiko Split':'Jita Split';
 if(live&&onToggle){const next=side==='jita-buy'?'Jita Sell':'Jita Buy';return <button type="button" className="price-reference-toggle price-reference-label" data-reference={side} title={t('Cambiar esta tabla a ','Switch this table to ')+next} aria-label={label+' · '+t('Cambiar esta tabla a ','Switch this table to ')+next} onClick={onToggle}>{label}<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 5h12l-3-3M14 11H2l3 3"/></svg></button>;}
 return <span className="price-reference-label" data-reference={live?side:undefined} title={live?t('Referencia configurada en Finanzas','Reference configured in Finance')+' · '+label:t('Precios de demostración, no cotizaciones de Jita.','Demo prices, not Jita quotes.')}>{live?label:t('Precio U','Unit Price')}</span>;
}
