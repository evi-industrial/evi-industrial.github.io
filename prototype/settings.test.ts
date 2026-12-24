import assert from 'node:assert/strict';
import {defaultSettings,previewLegacy} from './settings.ts';
const fixtures:Record<string,string>={
 'jsl.uiLanguage':'"en"','jsl.esiInventoryMode626':'"auto"','jsl.esiStation632':'"999"','jsl.esiFacilities624':JSON.stringify({manufacture:{station:'999'},ice:{station:'888'}}),
 'industry.manager.v2':JSON.stringify({plans:[{id:'a',name:'Fuel',data:{item:4247,fields:{runs:'200',me:'10',te:'20',taxm:'99'},manual:{m16274:{purchase:0}}}},{id:'bad',name:'Bad',data:{item:4247,fields:{runs:'NaN'}}}],lots:[{id:'keep'}]})
};
const before=JSON.stringify(fixtures);const keys:string[]=[];const out=previewLegacy({getItem(k){keys.push(k);return fixtures[k]??null;}});
assert.equal(out.settings.language,'en');assert.equal(out.settings.inventory.stationId,'999');assert.equal(out.settings.facilities.ice,'888');
assert.equal(out.settings.inventory.characterIds,null);assert.equal(out.settings.finance.buyReference,'jita-buy');assert.equal(out.settings.finance.sellReference,'jita-buy');
assert.deepEqual(out.plans,[{id:'a',name:'Fuel',productId:4247,runs:200,me:10,te:20,manualPrices:{},state:'saved',needsReview:true}]);
assert.equal(out.complete,false);assert.equal(out.issues.length,3);assert.equal(JSON.stringify(fixtures),before);
assert.equal(keys.some(k=>k.includes('oauth')||k.includes('vault')),false);
assert.deepEqual(previewLegacy({getItem:()=>null}).settings,defaultSettings());
assert.equal(previewLegacy({getItem:k=>k==='industry.manager.v2'?'!':null}).issues.length,1);
console.log('PASS 13 settings and migration-preview assertions');
