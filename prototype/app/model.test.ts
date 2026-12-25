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
assert.equal(buildModel({...initialDraft,transport:'courier'},initialStock,'private-contract',ctx).ledger.totals,null);
assert.equal(readDraft({getItem:()=>JSON.stringify({...initialDraft,transport:'courier'})}).transport,'courier');
