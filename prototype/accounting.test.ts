import assert from 'node:assert/strict';
import {accountProject} from './accounting.ts';
const rows=[{id:1,name:'X',quantity:100,available:60,remaining:40}];
const lots=[{id:'paid1',typeId:1,quantity:20,unitCost:700n}];
const expenses=[{id:'installation',label:'Installation',amount:5000n,paid:false},{id:'shipping',label:'Shipping',amount:1000n,paid:true}];
const calc=accountProject(rows,lots,{1:1000n},expenses,150000n);
assert.equal(calc.status,'complete');
assert.deepEqual(calc.totals,{spent:15000n,pending:45000n,owned:40000n,cashCost:60000n,economicCost:100000n,economicProfit:50000n,cashProfit:90000n,futureNetCash:105000n,roiBps:5000n});
assert.equal(calc.lines.reduce((n,l)=>n+l.amount,0n),calc.totals!.economicCost);
assert.equal(accountProject(rows,lots,{1:2000n},expenses,150000n).totals!.spent,15000n);
assert.equal(accountProject(rows,lots,{1:0n},expenses,150000n).totals!.owned,0n);
assert.equal(accountProject(rows,lots,{},expenses,150000n).totals,null);
assert.equal(accountProject(rows,lots,{1:1000n},expenses,null).totals,null);
assert.equal(accountProject([{...rows[0],available:null,remaining:null}],lots,{1:1000n},expenses,150000n).totals,null);
assert.throws(()=>accountProject(rows,[{...lots[0],quantity:61}],{1:1000n},expenses,150000n));
assert.throws(()=>accountProject(rows,[...lots,...lots],{1:1000n},expenses,150000n));
assert.throws(()=>accountProject(rows,lots,{1:1000n},[...expenses,expenses[0]],150000n));
assert.throws(()=>accountProject([rows[0],rows[0]],lots,{1:1000n},expenses,150000n));
assert.throws(()=>accountProject([{...rows[0],remaining:41}],lots,{1:1000n},expenses,150000n));
console.log('PASS 13 accounting assertions');

// Missing sale prices do not erase independently verified investment and costs.
const noSale=accountProject(rows,lots,{1:1000n},expenses,null);assert.equal(noSale.totals,null);assert.equal(noSale.cash?.pending,45000n);assert.equal(noSale.costs?.economicCost,100000n);
const ownedOnly=accountProject([{id:1,name:'X',quantity:100,available:100,remaining:0}],[],{},expenses,150000n);assert.equal(ownedOnly.cash?.pending,5000n);assert.equal(ownedOnly.costs,null);assert.equal(ownedOnly.totals,null);
assert.equal(accountProject(rows,lots,{},expenses,150000n).cash,null);
assert.equal(accountProject(rows,lots,{1:1000n},expenses,150000n,['Installation estimate']).cash,null);
