import {readAcquisition} from './acquisition-data.ts';
import type {AcquisitionData} from './acquisition-data.ts';
import {readCatalog} from './catalog.ts';
import type {IndustrialRecipe} from './catalog.ts';
export const pinnedRelease='/tranquility/20261217T111834Z/';
export const defaultRecipeKey='4315:m:4247';
export type CurrentCatalog={release:string;recipes:ReadonlyMap<string,IndustrialRecipe>;names:ReadonlyMap<number,string>;acquisition?:AcquisitionData};
const obj=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid SDE object');return x as Record<string,unknown>;};
const id=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
export function readCurrent(raw:unknown):CurrentCatalog{
 const c=obj(raw);if(c.schemaVersion!==1||c.release!==pinnedRelease||!Array.isArray(c.variants))throw Error('Unexpected SDE release');
 const types=obj(c.names),names:Record<string,[string]>={},published=new Set<number>();
 for(const [k,v] of Object.entries(types)){const n=obj(v);if(!id(Number(k))||String(Number(k))!==k||typeof n.name!=='string'||!n.name)throw Error('Invalid SDE type');names[k]=[n.name];if(n.published===true)published.add(Number(k));}
 const recipes=new Map<string,IndustrialRecipe>();
 for(const raw of c.variants){const r=obj(raw);if(!id(r.productId)||!id(r.bp)||!['m','r'].includes(String(r.a)))throw Error('Invalid variant identity');
  if(!published.has(r.productId)||!published.has(r.bp))continue;
  // Validate each variant with only its referenced names, avoiding repeated parsing of the whole type table.
  if(!Array.isArray(r.m))throw Error('Invalid variant materials');
  const ids=[r.productId,r.bp,...r.m.map(p=>Array.isArray(p)?p[0]:null)];
  const subset=Object.fromEntries(ids.map(i=>[String(i),names[String(i)]]));
  const parsed=readCatalog({[r.productId]:r},subset,String(c.release)).recipes.get(r.productId)!;
  const key=[r.bp,r.a,r.productId].join(':');if(recipes.has(key))throw Error('Duplicate variant');
  recipes.set(key,parsed);
 }
 if(!recipes.has(defaultRecipeKey))throw Error('Default recipe missing');
 const nameMap=new Map(Object.entries(names).map(([k,v])=>[Number(k),v[0]]));
 const acquisition=c.planetary===undefined&&c.iceMaterials===undefined?undefined:readAcquisition(c,nameMap);
 return {release:String(c.release),recipes,names:nameMap,acquisition};
}
export function findVariants(c:CurrentCatalog,query:string,limit=24){
 const q=query.trim().toLowerCase();return [...c.recipes].filter(([k,r])=>!q||r.name.toLowerCase().includes(q)||r.blueprintName.toLowerCase().includes(q)||String(r.id)===q||k===q).sort(([,a],[,b])=>Number(!a.name.toLowerCase().startsWith(q))-Number(!b.name.toLowerCase().startsWith(q))||a.name.localeCompare(b.name)||a.blueprintId-b.blueprintId).slice(0,limit);
}
