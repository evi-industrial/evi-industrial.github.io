import assert from 'node:assert/strict';
import {buildModel,initialDraft,initialStock,readDraft,storageKey} from './model.ts';
const baseline=buildModel(initialDraft,initialStock,'private-contract');
assert.equal(baseline.units,8000);
assert.equal(baseline.durationSeconds,144000);
assert.equal(baseline.rows.find(r=>r.id===16274)?.remaining,21000);
assert.equal(buildModel({...initialDraft,me:0},initialStock,'private-contract').rows.find(r=>r.id===16274)?.remaining,30000);
const te0=buildModel({...initialDraft,te:0},initialStock,'private-contract');
assert.equal(te0.durationSeconds,180000);
assert.deepEqual(te0.rows,baseline.rows);
assert.deepEqual(te0.ledger,baseline.ledger);
assert.equal(baseline.sale!.tax+baseline.sale!.broker,0n);
assert.equal(buildModel(initialDraft,{...initialStock,status:'unknown'},'private-contract').ledger.totals,null);
assert.equal(buildModel(initialDraft,{...initialStock,status:'unknown'},'private-contract').copy,null);
const manual=buildModel({...initialDraft,manual:{16274:'0'}},initialStock,'private-contract');
assert.equal(manual.rows.find(r=>r.id===16274)?.price.value,0n);
assert.equal(baseline.ledger.totals!.pending-manual.ledger.totals!.pending,252000000n);
assert.equal(readDraft({getItem:k=>k===storageKey?JSON.stringify(initialDraft):null}).te,20);
assert.throws(()=>readDraft({getItem:()=>'{'}));
console.log('PASS 14 integrated model assertions');

const bp=buildModel({...initialDraft,blueprintPrices:{4315:'1234'}},initialStock,'private-contract');assert.equal(bp.blueprintRows.length,1);assert.equal(bp.blueprint.expense,123400n);assert.equal(bp.blueprint.remaining,1);const removed=buildModel({...initialDraft,blueprintRemoved:[4315],additionalBlueprintCost:'50'},initialStock,'private-contract');assert.equal(removed.blueprint.expense,0n);assert.equal(removed.componentCost,5000n);assert.equal(bp.ledger.totals!.pending-removed.ledger.totals!.pending,118400n);const migrated=readDraft({getItem:()=>JSON.stringify({...initialDraft,blueprint:{kind:'bpc',source:'purchase',copyRuns:100,unitPrice:'500'}})});assert.deepEqual(migrated.blueprintRemoved,[4315]);assert.equal(migrated.additionalBlueprintCost,'1000.00');assert.equal(migrated.legacyCopyRuns,100);assert.equal(Object.hasOwn(migrated,'blueprint'),false);

const withoutSale=buildModel({...initialDraft,installation:'0',blueprintRemoved:[4315]},initialStock,'private-contract',{rows:baseline.rows,settingsPrices:Object.fromEntries(baseline.rows.map(r=>[r.id,'1'])),market:{mode:'live',quotes:new Map(),buy:'jita-buy',sell:'jita-buy',now:1}});assert.equal(withoutSale.sale,null);assert.ok(withoutSale.ledger.cash);assert.ok(withoutSale.ledger.costs);assert.equal(withoutSale.ledger.totals,null);

import {financeDefaults} from './finance.ts';
import {accountProject} from '../accounting.ts';
const audit=accountProject([{id:1,name:'Owned',quantity:1,available:1,remaining:0},{id:2,name:'Missing',quantity:1,available:0,remaining:1}],[],{1:61457637786n,2:2294445760n},[{id:'installation',label:'Installation',amount:3847495647n,paid:false}],65919000000n);
assert.equal(audit.totals?.economicCost,67599579193n);assert.equal(audit.totals?.economicProfit,-1680579193n);assert.equal(audit.totals?.cashProfit,59777058593n);assert.equal(audit.totals?.roiBps,-248n);
const ctx={rows:baseline.rows,settingsPrices:{16274:'120.00'},finance:{...financeDefaults,freight:'10000000'}};
assert.equal(buildModel(initialDraft,initialStock,'private-contract',ctx).ledger.totals?.pending,baseline.ledger.totals?.pending);
assert.equal(buildModel({...initialDraft,transport:'manual'},initialStock,'private-contract',ctx).ledger.totals!.pending-baseline.ledger.totals!.pending,1000000000n);
assert.equal(buildModel({...initialDraft,courierIds:[16274]},initialStock,'private-contract',ctx).ledger.totals,null);
assert.equal(readDraft({getItem:()=>JSON.stringify({...initialDraft,transport:'courier'})}).transport,undefined);assert.deepEqual(readDraft({getItem:()=>JSON.stringify({...initialDraft,courierIds:[16274]})}).courierIds,[16274]);

const ozone={id:16273,name:'Liquid Ozone',quantity:300000,available:2792,remaining:297208};
const courierCatalog={release:'fixture',recipes:new Map([['4315:m:4247',baseline.recipe]]),names:new Map([[16273,'Liquid Ozone']]),volumes:new Map([[16273,0.4]])};
const courierContext={rows:[ozone],settingsPrices:{16273:'77.20'},catalog:courierCatalog,market:{mode:'live' as const,buy:'jita-buy' as const,sell:'jita-buy' as const,now:1,quotes:new Map([[16273,{id:16273,buy:7720n,sell:7720n,observedAt:0,expiresAt:2}]])}};
const courierDraft={...initialDraft,salePrice:'16480',installation:'38474956.47',blueprintRemoved:[4315]};
const noCourier=buildModel(courierDraft,initialStock,'private-contract',courierContext);
const withCourier=buildModel({...courierDraft,courierIds:[16273]},initialStock,'private-contract',courierContext);
assert.equal(withCourier.ledger.totals!.economicCost-noCourier.ledger.totals!.economicCost,8800000000n);
assert.equal(withCourier.ledger.totals!.cashCost-noCourier.ledger.totals!.cashCost,8800000000n);
assert.equal(withCourier.ledger.lines.filter(l=>l.key==='expense:courier').length,1);
assert.equal(noCourier.ledger.lines.filter(l=>l.key==='expense:courier').length,0);
assert.equal(withCourier.cargo[0].totalVolume,118883.2);

const selectedBreak=buildModel({...courierDraft,salePrice:undefined,salePriceChoice:'break-even'},initialStock,'private-contract',courierContext);
assert.equal(selectedBreak.salePrice,selectedBreak.breakEven);assert.ok(selectedBreak.ledger.totals!.economicProfit>=0n);
const selectedMin=buildModel({...courierDraft,salePrice:undefined,salePriceChoice:'minimum-profit'},initialStock,'private-contract',courierContext);assert.ok(selectedMin.ledger.totals!.economicProfit>0n);
const qctx={...courierContext,market:{...courierContext.market,quotes:new Map([...courierContext.market.quotes,[4247,{id:4247,buy:1600000n,sell:2000000n,observedAt:0,expiresAt:2}] as const])}};
const fiko=buildModel({...courierDraft,salePrice:undefined,salePriceChoice:'fiko-split'},initialStock,'private-contract',qctx);assert.equal(fiko.salePrice,1700000n);
assert.equal(buildModel({...courierDraft,courierIds:[16273],manual:{16273:'1'}},initialStock,'private-contract',courierContext).courier.cost,withCourier.courier.cost);

// Markup applies to each reference and actual net revenue, never costs or raw break-even.
for(const channel of ['private-contract','market-order','instant-market'] as const){const d={...courierDraft,salePrice:undefined,salePriceChoice:'fiko-split' as const};const original=buildModel(d,initialStock,channel,qctx);for(const pct of [0,1,5,15,100]){const adjusted=buildModel({...d,saleMarkupPct:pct},initialStock,channel,qctx);assert.equal(adjusted.breakEven,original.breakEven);assert.deepEqual(adjusted.ledger.costs,original.ledger.costs);for(const option of adjusted.saleOptions){const base=original.saleOptions.find(o=>o.id===option.id)!;assert.equal(option.price,base.price===null?null:(base.price*BigInt(100+pct)+99n)/100n);const selected=buildModel({...d,salePriceChoice:option.id,saleMarkupPct:pct},initialStock,channel,qctx);assert.equal(selected.salePrice,option.price);assert.equal(selected.ledger.totals?.economicProfit??null,option.profit);}assert.equal(adjusted.salePrice,(1700000n*BigInt(100+pct)+99n)/100n);if(pct>0)assert.equal(adjusted.recommendedSale,null);}}
assert.equal(buildModel({...courierDraft,saleMarkupPct:100},initialStock,'private-contract',qctx).salePrice,1648000n);
assert.equal(readDraft({getItem:()=>JSON.stringify({...initialDraft,saleMarkupPct:15})}).saleMarkupPct,15);for(const invalid of [-1,101,2.5,'5'])assert.throws(()=>readDraft({getItem:()=>JSON.stringify({...initialDraft,saleMarkupPct:invalid})}));

import {financialSummary,estimateFromRetainedStock} from './model.ts';
const retained={...initialStock,status:'stale' as const};const verified=buildModel(initialDraft,retained,'private-contract');assert.equal(verified.ledger.totals,null);assert.equal(verified.copy,null);const estimate=estimateFromRetainedStock(retained,retained.stationId,assumed=>buildModel(initialDraft,assumed,'private-contract'));assert.deepEqual(estimate,financialSummary(baseline));assert.equal(retained.status,'stale');assert.equal(estimateFromRetainedStock(retained,'different',()=>{throw Error('wrong scope');}),null);assert.equal(estimateFromRetainedStock(initialStock,initialStock.stationId,()=>{throw Error('unnecessary estimate');}),null);assert.equal(estimateFromRetainedStock(retained,retained.stationId,assumed=>buildModel(initialDraft,assumed,'private-contract',{rows:baseline.rows,settingsPrices:{},market:{mode:'live',quotes:new Map(),buy:'jita-buy',sell:'jita-buy',now:1}})),null);

// Scoped table quotes: one table changes only its own cost, never global defaults or sale revenue.
const scopedRows=[ozone,{id:34,name:'Tritanium',quantity:10,available:0,remaining:10}];
const scopedContext={...courierContext,rows:scopedRows,settingsPrices:{},market:{...courierContext.market,quotes:new Map([[16273,{id:16273,buy:100n,sell:200n,observedAt:0,expiresAt:2}],[34,{id:34,buy:300n,sell:400n,observedAt:0,expiresAt:2}],[4315,{id:4315,buy:1000n,sell:2000n,observedAt:0,expiresAt:2}]])}};
const scopedDraft={...courierDraft,blueprintRemoved:undefined};
const beforeScope=buildModel(scopedDraft,initialStock,'private-contract',scopedContext);
const afterBlueprint=buildModel({...scopedDraft,tableReferences:{'blueprints:manufacturing':'jita-sell'}},initialStock,'private-contract',scopedContext);
assert.deepEqual(afterBlueprint.rows,beforeScope.rows);assert.equal(afterBlueprint.salePrice,beforeScope.salePrice);assert.equal(afterBlueprint.blueprint.expense,2000n);assert.equal(afterBlueprint.ledger.totals!.economicProfit,beforeScope.ledger.totals!.economicProfit-1000n);
const afterMinerals=buildModel({...scopedDraft,tableReferences:{'materials:minerals':'jita-sell'}},initialStock,'private-contract',scopedContext);assert.equal(afterMinerals.rows.find(r=>r.id===34)?.price.value,400n);assert.equal(afterMinerals.rows.find(r=>r.id===16273)?.price.value,100n);assert.equal(afterMinerals.blueprint.expense,beforeScope.blueprint.expense);assert.equal(afterMinerals.ledger.totals!.economicProfit,beforeScope.ledger.totals!.economicProfit-1000n);
assert.equal(buildModel({...scopedDraft,manual:{34:'0'},tableReferences:{'materials:minerals':'jita-sell'}},initialStock,'private-contract',scopedContext).rows.find(r=>r.id===34)?.price.value,0n);
assert.deepEqual(readDraft({getItem:()=>JSON.stringify({...initialDraft,tableReferences:{'materials:ice':'jita-sell','blueprints:manufacturing':'jita-buy','pi:purchases':'jita-split'}})}).tableReferences,{'materials:ice':'jita-sell','blueprints:manufacturing':'jita-buy','pi:purchases':'jita-split'});
assert.throws(()=>readDraft({getItem:()=>JSON.stringify({...initialDraft,tableReferences:{'materials:ice':'invalid'}})}));
const individualRefs={'materials:ice':'jita-sell','material:16273':'jita-buy'} as const;const perItem=buildModel({...scopedDraft,tableReferences:individualRefs},initialStock,'private-contract',scopedContext);assert.equal(perItem.rows.find(r=>r.id===16273)?.price.value,100n);assert.equal(perItem.rows.find(r=>r.id===34)?.price.value,300n);assert.deepEqual(readDraft({getItem:()=>JSON.stringify({...initialDraft,tableReferences:individualRefs})}).tableReferences,individualRefs);assert.equal(buildModel({...scopedDraft,manual:{16273:'0'},tableReferences:individualRefs},initialStock,'private-contract',scopedContext).rows.find(r=>r.id===16273)?.price.value,0n);
