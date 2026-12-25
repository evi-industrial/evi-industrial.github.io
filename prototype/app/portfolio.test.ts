import assert from 'node:assert/strict';
import {portfolio} from './portfolio.ts';
import {defaults,savePlan} from './workspace.ts';
import {initialStock} from './model.ts';
import {helium} from '../helium.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
const recipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing' as const,baseSeconds:900,legacyCopyRuns:null};
const catalog={release:'fixture',recipes:new Map([['4315:m:4247',recipe]]),names:new Map()} as CurrentCatalog;
const inputs={now:1,quotes:new Map(),industryData:null};
let w=savePlan(defaults(),'First','a',1,true);w=savePlan({...w,selectedId:null},'Second','b',2,true);
const p=portfolio(w,initialStock,catalog,inputs);
assert.equal(p.complete,2);assert.equal(p.projects[0].model.rows.find(r=>r.id===16274)?.available,60000);assert.equal(p.projects[1].model.rows.find(r=>r.id===16274)?.available,0);
assert.equal(p.total?.economicProfit,p.projects.reduce((n,p)=>n+p.model.ledger.totals!.economicProfit,0n));
assert.equal(p.total?.owned,p.projects[0].model.ledger.totals?.owned);
assert.equal(p.total?.roiBps,p.total!.economicProfit*10000n/p.total!.economicCost);
assert.equal(portfolio(w,{...initialStock,status:'unknown'},catalog,inputs).total,null);
assert.equal(portfolio({...w,settings:{...w.settings,marketMode:'live'}},initialStock,catalog,inputs).total,null);
assert.equal(portfolio({...w,draft:{...w.draft,runs:1}},initialStock,catalog,inputs).total?.economicCost,p.total?.economicCost);
const lot={id:'same',typeId:16274,stationId:'demo',quantity:1,unitPrice:'1',fee:'0',received:true,recordedAt:1};
const conflict={...w,plans:w.plans.map(p=>({...p,draft:{...p.draft,purchases:[lot]}}))};
assert.equal(portfolio(conflict,initialStock,catalog,inputs).duplicatePurchases,1);
assert.equal(portfolio(conflict,initialStock,catalog,inputs).total,null);
console.log('PASS aggregate project ledger, reserved stock, incomplete totals and duplicate purchase guard');

const savedCost=portfolio(w,initialStock,catalog,inputs).total?.economicCost;const edited={...w,selectedId:'a',draft:{...w.draft,runs:1}};assert.equal(portfolio(edited,initialStock,catalog,inputs).total?.economicCost,savedCost);

const missingStock=portfolio(w,{...initialStock,status:'unknown'},catalog,inputs);assert.equal(missingStock.metrics.pending,null);assert.equal(missingStock.metrics.economicCost,null);assert.equal(missingStock.metrics.netRevenue,p.total?.netRevenue);assert.equal(p.metrics.pending,p.total?.pending);assert.equal(p.metrics.economicCost,p.total?.economicCost);assert.equal(p.metrics.futureNetCash,p.total?.futureNetCash);assert.equal(portfolio(conflict,initialStock,catalog,inputs).metrics.pending,null);
