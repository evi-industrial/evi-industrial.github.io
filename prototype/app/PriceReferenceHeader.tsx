import type {Reference} from '../market.ts';
export type PriceHeaderProps={side:Reference;live:boolean;t:(es:string,en:string)=>string};
export function PriceReferenceHeader({side,live,t}:PriceHeaderProps){
 const label=side==='jita-buy'?'Jita Buy':side==='jita-sell'?'Jita Sell':side==='fiko-split'?'Fiko Split':'Jita Split';
 return <span className="price-reference-label" data-reference={live?side:undefined} title={live?t('Referencia configurada en Finanzas','Reference configured in Finance')+' · '+label:t('Precios de demostración, no cotizaciones de Jita.','Demo prices, not Jita quotes.')}>{live?label:t('Precio U','Unit Price')}</span>;
}
