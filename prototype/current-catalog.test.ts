import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCurrent,pinnedRelease,findVariants,defaultRecipeKey} from './current-catalog.ts';
const raw=JSON.parse(readFileSync(new URL('./public/catalog-current.json',import.meta.url),'utf8'));
const c=readCurrent(raw);
assert.equal(c.release,pinnedRelease);assert.equal(c.recipes.size,4241);
assert.equal(c.recipes.get(defaultRecipeKey)?.output,40);
assert.equal(findVariants(c,'Rifter')[0][1].id,587);
assert.equal(findVariants(c,'Nitrogen Fuel Block')[0][1].id,4051);
assert.equal(c.recipes.get('691:m:587')?.baseSeconds,6000);
assert.throws(()=>readCurrent({...raw,release:'latest'}));
assert.throws(()=>readCurrent({...raw,variants:[...raw.variants,raw.variants.find((r:{productId:number;bp:number})=>r.productId===4247&&r.bp===4315)]}));
console.log('PASS pinned current catalog and variant selection');

assert.ok(c.inventions&&c.inventions.size>100,'pinned catalog contains invention routes');
assert.ok(c.groups&&[...c.groups.values()].includes('Moon Materials'),'pinned groups classify lunar materials');

assert.ok(c.volumes&&c.volumes.size>0);assert.ok([...c.names.values()].some(n=>n==='Barren Command Center'));assert.ok(c.acquisition&&[...c.acquisition.pi.values()].some(r=>r.inputs.every(m=>c.volumes?.has(m.id))));

assert.equal(c.capacities?.get(2524),500);assert.equal(c.capacities?.get(2544),10000);assert.equal(c.capacities?.get(2541),12000);assert.equal(c.names.get(2482),'Temperate High-Tech Production Plant');

import {fullSupplyChain,fullChainForecast} from './app/component-plan.ts';
import {initialDraft} from './app/model.ts';
const seal=findVariants(c,'Auto-Integrity Preservation Seal').find(([,r])=>r.name==='Auto-Integrity Preservation Seal');assert.ok(seal);const chain=fullSupplyChain(c,seal[1]);assert.ok(chain.keys.length>1);assert.ok(chain.keys.some(k=>c.recipes.get(k)?.activity==='reaction'));const forecast=fullChainForecast(c,seal[1],{...initialDraft,recipeKey:seal[0],runs:100},{});assert.ok(forecast?.graph.status==='confirmed');assert.ok(forecast.graph.purchases.some(r=>c.groups?.get(r.id)==='Moon Materials'));assert.ok(forecast.graph.jobs.some(j=>j.activity==='reaction'));assert.ok(forecast.graph.jobs.some(j=>j.productId===seal[1].id));

import {chainActivities,completeReactionPreview,reactionChainSelection,completeInventionTargets,reactionIndex,reactionTier} from './app/route-planner.ts';
assert.equal(chainActivities(c,seal[1]).reactions,true);assert.equal(chainActivities(c,c.recipes.get('691:m:587')!).reactions,false);assert.equal(chainActivities(c,c.recipes.get('691:m:587')!).invention,false);const rp=completeReactionPreview(c,forecast.graph,{});assert.ok(rp);assert.ok(rp.jobs.some(j=>j.tier==='basic'));assert.ok(rp.jobs.some(j=>j.tier==='advanced'));assert.ok([...rp.inputs.keys()].some(id=>c.groups?.get(id)==='Moon Materials'));assert.ok(reactionChainSelection(c,seal[1],chain.keys,[])?.length);const t2=[...c.recipes].find(([,r])=>c.inventions?.has(r.blueprintId));assert.ok(t2);assert.equal(chainActivities(c,t2[1]).invention,true);assert.ok(completeInventionTargets(c,t2[1],100,undefined,undefined).some(t=>t.inPlan));

// Current pinned SDE supplies authoritative copy limits for both regression products.
assert.equal(c.recipes.get('4315:m:4247')?.legacyCopyRuns,200);assert.equal(seal[1].legacyCopyRuns,200);
