import assert from 'node:assert/strict';
import {recordReview,reviewDelta} from './project-history.ts';
const rows=[{id:34,name:'Tritanium',quantity:100,available:30,remaining:70}];
const a=recordReview({},'p',rows,'A','recipe',1);
const b=recordReview(a,'p',[{...rows[0],available:60,remaining:40}],'A','recipe',2);
assert.deepEqual(reviewDelta(b.p[0],b.p[1]),[{id:34,change:30}]);
assert.equal(recordReview(b,'p',rows,'A','recipe',2),b);
assert.equal(recordReview(b,'p',[{...rows[0],available:null,remaining:null}],'A','recipe',3),b);
const c=recordReview(b,'p',rows,'B','recipe',3);assert.equal(reviewDelta(c.p[1],c.p[2]),null);
const d=recordReview(c,'p',rows,'B','changed',4);assert.equal(reviewDelta(d.p[2],d.p[3]),null);
console.log('PASS comparable project observations and unknown-stock protection');

import {defaults,savePlan,movePriority,setProjectActive,activeAllocations} from './workspace.ts';
import {initialStock} from './model.ts';
let w=savePlan(defaults(),'First','first',1,true);w=savePlan({...w,selectedId:null},'Second','second',2,true);
const before=activeAllocations(w,initialStock);assert.equal(before[0].id,'first');assert.equal(before[0].rows.find(r=>r.id===16274)?.available,60000);assert.equal(before[1].rows.find(r=>r.id===16274)?.available,0);
w=movePriority(w,'second',-1);assert.equal(activeAllocations(w,initialStock)[0].id,'second');w=setProjectActive(w,'second',false);assert.equal(activeAllocations(w,initialStock).length,1);assert.equal(activeAllocations(w,initialStock)[0].rows.find(r=>r.id===16274)?.available,60000);
console.log('PASS priority reorder and pause release shared inventory');
