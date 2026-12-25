import assert from 'node:assert/strict';
import {exportBackup,inspectBackup,restoreBackup} from './backup.ts';
import {defaults,savePlan} from './workspace.ts';
import {helium} from '../helium.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
const r={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing' as const,baseSeconds:900,legacyCopyRuns:null};
const c:CurrentCatalog={release:'fixture',recipes:new Map([['4315:m:4247',r]]),names:new Map([[4247,r.name],[16274,'Helium Isotopes']])} as CurrentCatalog;
const w=savePlan(defaults(),'Fuel','p',1,true);
const raw=exportBackup({...w,settings:{...w.settings,...{access:'secret-fixture'}}},c.release,2,c);
assert.equal(raw.includes('secret-fixture'),false);
const b=inspectBackup(raw,c);
assert.equal(b.workspace.plans[0].name,'Fuel');
const restored=restoreBackup(defaults(),b.workspace);
assert.equal(restored.plans[0].active,false);assert.equal(restored.plans[0].needsReview,true);assert.equal(restored.settings.inventoryConfirmed,false);
assert.throws(()=>restoreBackup(w,b.workspace),/preserved/);
assert.throws(()=>inspectBackup('{"format":"wrong"}',c));
console.log('PASS workspace backup validation and non-destructive restoration');

assert.throws(()=>restoreBackup({...defaults(),settings:{...defaults().settings,language:'en'}},b.workspace),/preserved/);
