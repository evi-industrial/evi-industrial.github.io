import type { Requirement } from './engine.ts';
export type PurchasedLot = { id: string; typeId: number; quantity: number; unitCost: bigint };
export type Expense = { id: string; label: string; amount: bigint; paid: boolean };
export type AccountingLine = { key: string; label: string; kind: 'recorded'|'pending'|'owned'|'expense'; amount: bigint; paid: boolean };
const validQuantity=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const validMoney=(n:bigint)=>typeof n==='bigint'&&n>=0n;
// Lots must be preallocated to this project, reconciled with physical stock, and in FIFO order.
// They are not additional inventory. Costs are cents of ISK; quote overrides are resolved upstream.
export function accountProject(rows: readonly Requirement[], lots: readonly PurchasedLot[], quotes: Readonly<Record<number,bigint>>, expenses: readonly Expense[], netRevenue: bigint|null, additionalMissing:readonly string[]=[] ) {
  const missing:string[]=[...additionalMissing]; const lines:AccountingLine[]=[];let cashBlocked=additionalMissing.length>0;
  const rowIds=new Set<number>(); const lotIds=new Set<string>(); const expenseIds=new Set<string>();
  for(const lot of lots){if(!lot.id||lotIds.has(lot.id)||!validQuantity(lot.quantity)||!validMoney(lot.unitCost)||!Number.isSafeInteger(lot.typeId)||lot.typeId<=0)throw new Error('Invalid or duplicate purchase lot');lotIds.add(lot.id);}
  for(const row of rows){
    if(rowIds.has(row.id)||!Number.isSafeInteger(row.id)||row.id<=0||!validQuantity(row.quantity))throw new Error('Invalid or duplicate requirement');rowIds.add(row.id);
    if(row.available===null||row.remaining===null){missing.push(row.name+': inventory');cashBlocked=true;continue;}
    if(!validQuantity(row.available)||!validQuantity(row.remaining)||row.available+row.remaining!==row.quantity)throw new Error('Unbalanced inventory allocation');
    const rowLots=lots.filter(l=>l.typeId===row.id); const recordedQty=rowLots.reduce((n,l)=>n+l.quantity,0);
    if(!validQuantity(recordedQty)||recordedQty>row.available)throw new Error('Purchase lots exceed allocated inventory');
    for(const l of rowLots)lines.push({key:'lot:'+l.id,label:row.name,kind:'recorded',amount:BigInt(l.quantity)*l.unitCost,paid:true});
    const ownQty=row.available-recordedQty;
    const quote=quotes[row.id];
    if((ownQty>0||row.remaining>0)&&quote===undefined){missing.push(row.name+': price');if(row.remaining>0)cashBlocked=true;continue;}
    if(quote!==undefined&&!validMoney(quote))throw new Error('Invalid price');
    if(ownQty)lines.push({key:'owned:'+row.id,label:row.name,kind:'owned',amount:BigInt(ownQty)*quote!,paid:false});
    if(row.remaining)lines.push({key:'pending:'+row.id,label:row.name,kind:'pending',amount:BigInt(row.remaining)*quote!,paid:false});
  }
  if(lots.some(l=>!rowIds.has(l.typeId)))throw new Error('Purchase lot has no project requirement');
  for(const e of expenses){if(!e.id||expenseIds.has(e.id)||!validMoney(e.amount))throw new Error('Invalid or duplicate expense');expenseIds.add(e.id);lines.push({key:'expense:'+e.id,label:e.label,kind:'expense',amount:e.amount,paid:e.paid});}
  const cashLines=lines.filter(l=>l.kind!=='owned');
  const sum=(xs:readonly AccountingLine[])=>xs.reduce((n,l)=>n+l.amount,0n);
  const spent=sum(cashLines.filter(l=>l.paid)), pending=sum(cashLines.filter(l=>!l.paid)), owned=sum(lines.filter(l=>l.kind==='owned'));
  const cashCost=spent+pending,economicCost=cashCost+owned;
  const cash=cashBlocked?null:{spent,pending,cashCost};
  const costs=missing.length?null:{spent,pending,owned,cashCost,economicCost};
  if(netRevenue===null)missing.push('Sale revenue');
  if(missing.length)return {status:'incomplete' as const,missing,lines,cash,costs,totals:null};
  const economicProfit=netRevenue!-economicCost;
  return {status:'complete' as const,missing,lines,cash,costs,totals:{spent,pending,owned,cashCost,economicCost,economicProfit,cashProfit:netRevenue!-cashCost,futureNetCash:netRevenue!-pending,roiBps:economicCost===0n?null:economicProfit*10000n/economicCost}};
}
