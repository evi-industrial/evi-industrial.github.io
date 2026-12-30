import assert from 'node:assert/strict';
import {financeDefaults,validateFinance,procurementExpenses,resolveTradingFinance} from './finance.ts';
import {saleLedger} from '../engine.ts';
const rows=[{id:34,name:'Tritanium',quantity:200,available:100,remaining:100}];
assert.equal(procurementExpenses(rows,{34:10000n},financeDefaults).expenses.length,0);
const f=validateFinance({...financeDefaults,purchaseChannel:'buy-order',freight:'500'});
const p=procurementExpenses(rows,{34:10000n},f,true);
assert.equal(procurementExpenses(rows,{34:10000n},f).expenses.length,1);
assert.equal(p.expenses[0].amount,15000n);assert.equal(p.expenses[1].amount,50000n);
assert.equal(procurementExpenses(rows,{},f).complete,false);
assert.equal(procurementExpenses(rows,{34:1n},f).expenses[0].amount,10000n);
assert.equal(procurementExpenses([{...rows[0],available:200,remaining:0}],{34:10000n},f,true).expenses.length,1);
const sale=saleLedger(1000000n,'private-contract',f.salesTaxBps,f.salesBrokerBps,100n);
assert.equal(sale.tax,0n);assert.equal(sale.broker,0n);assert.equal(sale.contract,100n);
assert.throws(()=>validateFinance({...f,salesTaxBps:10001}));
console.log('PASS configurable transaction fees, purchase channels and pending costs');

import {estimateCourier} from './finance.ts';
const freightRows=[{id:34,name:'Tritanium',quantity:200,available:100,remaining:100}];
assert.deepEqual(estimateCourier(freightRows,new Map([[34,0.01]]),new Map([[34,101n]])),{volume:1,contracts:1,collateral:10100n,cost:1100000000n});
assert.equal(estimateCourier([{...freightRows[0],remaining:0,available:200}],new Map(),new Map()).cost,0n);
assert.equal(estimateCourier(freightRows,new Map([[34,0.01]]),new Map()).cost,null);
assert.equal(estimateCourier([{...freightRows[0],quantity:700002,available:0,remaining:700002}],new Map([[34,1]]),new Map([[34,100n]])).contracts,3);
assert.equal(estimateCourier([{...freightRows[0],remaining:null,available:null}],new Map(),new Map()).cost,null);

import {cargoBreakdown,breakEvenPrice} from './finance.ts';
const ozone=[{id:16273,name:'Liquid Ozone',quantity:300000,available:2792,remaining:297208}];
assert.deepEqual(cargoBreakdown(ozone,new Map([[16273,0.4]])),[{id:16273,name:'Liquid Ozone',quantity:297208,unitVolume:0.4,totalVolume:118883.2}]);
assert.equal(estimateCourier(ozone,new Map([[16273,0.4]]),new Map([[16273,7720n]])).cost,8800000000n);
assert.equal(estimateCourier(ozone,new Map(),new Map([[16273,7720n]])).cost,null);
assert.equal(breakEvenPrice(40000,67599579193n,'private-contract',financeDefaults),1690015n);
for(const channel of ['private-contract','direct','market-order','instant-market'] as const){const p=breakEvenPrice(40000,67599579193n,channel,financeDefaults)!;const net=(v:bigint)=>saleLedger(40000n*v,channel,financeDefaults.salesTaxBps,financeDefaults.salesBrokerBps,1000000n).net;assert.ok(net(p)>=67599579193n);assert.ok(net(p-1n)<67599579193n);}

import {materialCouriers} from './finance.ts';
const two=[{id:34,name:'Tritanium',quantity:3,available:1,remaining:2},{id:35,name:'Pyerite',quantity:5,available:1,remaining:4}];
const vv=new Map([[34,0.4],[35,0.4]]),pp=new Map([[34,101n],[35,101n]]);
assert.equal(materialCouriers(two,vv,pp,[]).cost,0n);const one=materialCouriers(two,vv,pp,[34]);assert.equal(one.cost,1100000000n);assert.equal(one.volume,1);assert.equal(one.otherVolume,2);assert.equal(one.collateral,300n);
const both=materialCouriers(two,vv,pp,[34,35]);assert.equal(both.cost,2200000000n);assert.equal(both.volume,3);assert.equal(both.otherVolume,0);
assert.equal(materialCouriers(two,vv,new Map([[34,101n]]),[34]).cost,1100000000n);assert.equal(materialCouriers(two,vv,new Map([[34,101n]]),[34,35]).cost,null);

assert.equal(resolveTradingFinance(undefined,0).finance.salesTaxBps,750);assert.equal(resolveTradingFinance(undefined,4).finance.salesTaxBps,420);assert.equal(resolveTradingFinance(undefined,5).finance.salesTaxBps,337);assert.equal(resolveTradingFinance(financeDefaults,0).finance.salesTaxBps,337);assert.equal(resolveTradingFinance({...financeDefaults,taxMode:'auto'},undefined).finance.salesTaxBps,337);assert.equal(validateFinance({...financeDefaults,taxMode:'auto'}).taxMode,'auto');

// Private procurement contracts: issuer pays the configured total once, recipient and direct trade pay none.
const issued=validateFinance({...financeDefaults,purchaseChannel:'private-contract'});
assert.equal(procurementExpenses(rows,{34:10000n},issued).expenses[0].amount,1000000n);
assert.equal(procurementExpenses([...rows,{...rows[0],id:35}],{34:10000n,35:10000n},issued).expenses.length,1);
assert.equal(procurementExpenses(rows,{34:10000n},validateFinance({...issued,purchaseContractFee:'20000'})).expenses[0].amount,2000000n);
assert.equal(procurementExpenses(rows,{34:10000n},validateFinance({...issued,purchaseChannel:'received-contract'})).expenses.length,0);
assert.equal(procurementExpenses([{...rows[0],remaining:0}],{34:10000n},issued).expenses.length,0);
assert.equal(procurementExpenses([{...rows[0],remaining:null}],{34:10000n},issued).complete,false);
