import assert from 'node:assert/strict';
import {reserveBlueprints} from './blueprint-reservations.ts';
import {helium} from '../helium.ts';
const recipe={...helium,name:'Helium Fuel Block',blueprintName:'Helium Fuel Block Blueprint',activity:'manufacturing' as const,baseSeconds:900,legacyCopyRuns:null};
const record={id:1,typeId:4315,locationId:60003760,flag:'Hangar',quantity:-2,runs:200,me:10,te:20};
const b={data:[record,{...record,id:2},{...record,id:3},{...record,id:4,runs:199},{...record,id:5,me:9}],expiresAt:100};
const j={data:[{id:100,blueprintId:2,status:'ready' as const}],expiresAt:100};
const p={id:'A',recipe,runs:450,me:10,te:20,intent:{kind:'bpc' as const,source:'purchase' as const,copyRuns:200,unitPrice:'1000'}};
const result=reserveBlueprints([p,{...p,id:'B'}],'60003760',b,j,1);
assert.deepEqual(result.get('A'),{status:'known',required:3,reserved:2,remaining:1,items:[1,3]});
assert.equal(result.get('B')?.remaining,3);
assert.equal(reserveBlueprints([p],'60003760',b,undefined,1).get('A')?.remaining,null);
assert.equal(reserveBlueprints([p],'60003760',b,j,100).get('A')?.status,'unknown');
assert.equal(reserveBlueprints([p],'60003761',b,j,1).get('A')?.reserved,0);
assert.equal(reserveBlueprints([{...p,id:'B'},p],'60003760',b,j,1).get('B')?.reserved,2);
console.log('PASS shared blueprint ownership, active job exclusion and exact copy reservation');

assert.equal(reserveBlueprints([p,{...p,id:'manual',intent:{kind:'bpo',source:'provided'}}],'60003760',b,j,1).get('A')?.remaining,null);
assert.throws(()=>reserveBlueprints([p,p],'60003760',b,j,1));
