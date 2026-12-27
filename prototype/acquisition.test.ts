import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCurrent} from './current-catalog.ts';
import {readAcquisition,compressedPurchaseRows} from './acquisition-data.ts';
import {planIce,iceDemand} from './ice.ts';
import {piDemand,evaluatePI,defaultPISchedule} from './pi.ts';
const raw=JSON.parse(readFileSync(new URL('./public/catalog-current.json',import.meta.url),'utf8'));
const c=readCurrent(raw),a=readAcquisition(raw,c.names);
assert.equal(a.pi.size,68);assert.equal(a.ice.length,12);
assert.equal(a.pi.get(9832)?.tier,2);assert.deepEqual(a.pi.get(9832)?.inputs.map(x=>[x.id,x.quantity]).sort((x,y)=>x[0]-y[0]),[[2390,40],[3645,40]]);
assert.equal(a.pi.get(9848)?.tier,3);assert.equal(a.pi.get(3645)?.output.quantity,20);assert.equal(a.pi.get(3645)?.seconds,1800);
assert.equal(a.ice.find(t=>t.id===17978)?.materials.find(x=>x.id===16274)?.quantity,483);
const need=new Map([[16274,21000],[16273,63000],[16272,20000],[16275,3600]]);
const ice=planIce(need,a.ice,906000,true,true);
assert.ok(ice.coverage.every(r=>r.output>=r.required));assert.ok(ice.total>=ice.lowerBound);
assert.equal(ice.blocks.find(r=>r.id===17978)?.quantity,48);
assert.equal(planIce(new Map([[16274,21000]]),a.ice,906000,true,true).total,48);
assert.equal(planIce(new Map([[16274,21000]]),a.ice,906000,true,true).provenMinimum,true);
assert.equal(planIce(new Map(),a.ice,906000,true,true).total,0);
assert.equal(iceDemand([{id:16274,name:'Helium Isotopes',quantity:10,available:null,remaining:null}]),null);
for(let n=1;n<=50;n++){const d=new Map([[16272,n*123],[16273,n*321],[16275,n*32]]);const p=planIce(d,a.ice,906000,true,false);assert.ok(p.coverage.every(r=>r.output>=r.required));assert.ok(p.total>=p.lowerBound);}
const pi=piDemand([{id:9832,name:'Coolant',quantity:10,available:5,remaining:5}],a.pi)!;
const p=evaluatePI(pi,a.pi,[{id:9832,planets:1}],{...defaultPISchedule,p2Hours:1,p2Factories:1},1,new Map());
assert.equal(p.buy.get(2390),40);assert.equal(p.buy.get(3645),40);assert.equal(p.buy.has(9832),false);
console.log('PASS pinned PI and ice data, integer coverage, 50 ice mixes and live schematic ratios');

assert.equal(c.compression?.get(17978),28436);assert.equal(c.compression?.get(16267),28435);assert.equal(c.compression?.get(16266),28439);assert.ok(a.ice.every(r=>c.compression?.has(r.id)));const purchases=compressedPurchaseRows(ice.blocks,c.compression!);assert.deepEqual(purchases.map(r=>r.quantity),ice.blocks.map(r=>r.quantity));assert.equal(purchases.find(r=>r.id===28436)?.quantity,48);assert.deepEqual(compressedPurchaseRows([{id:16274,quantity:21000}],c.compression!),[{id:16274,quantity:21000}]);assert.ok([...c.compression!].some(([raw,packed])=>c.names.get(raw)==='Veldspar'&&c.names.get(packed)==='Compressed Veldspar'));console.log('PASS compressed purchase identities and 1:1 reprocessing quantities');
