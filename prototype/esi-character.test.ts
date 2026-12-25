import assert from 'node:assert/strict';
import {activeSkills,CharacterData} from './esi-character.ts';
const skills=[{skill_id:3380,active_skill_level:5,trained_skill_level:5},{skill_id:2495,active_skill_level:4,trained_skill_level:5}];
assert.deepEqual(activeSkills({skills}),{industry:5,advancedIndustry:0,reactions:0,interplanetaryConsolidation:4});
assert.throws(()=>activeSkills({skills:[...skills,skills[0]]}));
let calls=0;const api=new CharacterData(async(id,force,scope)=>{assert.equal(id,'123');assert.equal(scope,'esi-skills.read_skills.v1');assert.equal(force,false);return 'fixture';},async(u,init)=>{calls++;assert.equal(new URL(String(u)).origin,'https://esi.evetech.net');if(String(u).includes('/skills/')){assert.equal(new Headers(init?.headers).get('authorization'),'Bearer fixture');return Response.json({skills});}assert.equal(new Headers(init?.headers).has('authorization'),false);return Response.json({name:'Jita 4-4',system_id:30000142});});
assert.equal((await api.skills('123')).interplanetaryConsolidation,4);
assert.equal((await api.station({id:'60003760',kind:'station',characterIds:['123'],name:null,systemId:null})).systemId,30000142);
assert.equal(calls,2);
console.log('PASS character active skills and public station metadata');

const attempts:string[]=[];const structure=new CharacterData(async id=>{attempts.push(id);return id;},async(_u,init)=>new Headers(init?.headers).get('authorization')==='Bearer 456'?Response.json({name:'Fixture Refinery',solar_system_id:30000142}):new Response('',{status:403}));const result=await structure.station({id:'1000000000001',kind:'structure',characterIds:['123','456'],name:null,systemId:null});assert.equal(result.name,'Fixture Refinery');assert.deepEqual(attempts,['123','456']);
