import {readAcquisition,readCompressionPairs} from './acquisition-data.ts';
import type {AcquisitionData} from './acquisition-data.ts';
import {readCatalog} from './catalog.ts';
import type {IndustrialRecipe} from './catalog.ts';
export const pinnedRelease='/tranquility/20261217T111834Z/';
export const defaultRecipeKey='4315:m:4247';
export type InventionRoute={source:number;target:number;chance:number;copies:number;seconds:number;materials:{id:number;quantity:number}[]};
export type CurrentCatalog={release:string;recipes:ReadonlyMap<string,IndustrialRecipe>;names:ReadonlyMap<number,string>;acquisition?:AcquisitionData;groups?:ReadonlyMap<number,string>;volumes?:ReadonlyMap<number,number>;cargoVolumes?:ReadonlyMap<number,number>;capacities?:ReadonlyMap<number,number>;compression?:ReadonlyMap<number,number>;inventions?:ReadonlyMap<number,readonly InventionRoute[]>};
const obj=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid SDE object');return x as Record<string,unknown>;};
const id=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
export function readCurrent(raw:unknown):CurrentCatalog{
 const c=obj(raw);if(c.schemaVersion!==1||c.release!==pinnedRelease||!Array.isArray(c.variants))throw Error('Unexpected SDE release');
 const types=obj(c.names),names:Record<string,[string]>={},published=new Set<number>(),groups=new Map<number,string>(),volumes=new Map<number,number>(),cargoVolumes=new Map<number,number>(),capacities=new Map<number,number>();
 for(const [k,v] of Object.entries(types)){const n=obj(v);if(!id(Number(k))||String(Number(k))!==k||typeof n.name!=='string'||!n.name)throw Error('Invalid SDE type');names[k]=[n.name];if(n.published===true)published.add(Number(k));if(typeof n.group==='string')groups.set(Number(k),n.group);if(typeof n.volume==='number'&&Number.isFinite(n.volume)&&n.volume>=0)volumes.set(Number(k),n.volume);if(typeof n.capacity==='number'&&Number.isFinite(n.capacity)&&n.capacity>0)capacities.set(Number(k),n.capacity);if(typeof n.packagedVolume==='number'&&Number.isFinite(n.packagedVolume)&&n.packagedVolume>=0)cargoVolumes.set(Number(k),n.packagedVolume);else if(n.repackable!==true&&volumes.has(Number(k)))cargoVolumes.set(Number(k),volumes.get(Number(k))!);}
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
 const inventions=new Map<number,InventionRoute[]>();
 if(c.inventions!==undefined){if(!Array.isArray(c.inventions))throw Error('Invalid invention catalog');for(const raw of c.inventions){const r=obj(raw);if(!id(r.source)||!id(r.target)||!id(r.copies)||!id(r.seconds)||typeof r.chance!=='number'||!Number.isFinite(r.chance)||r.chance<=0||r.chance>1||!Array.isArray(r.materials)||!nameMap.has(r.source)||!nameMap.has(r.target))throw Error('Invalid invention route');const materials=r.materials.map(x=>{const m=obj(x);if(!id(m.id)||!id(m.quantity)||!nameMap.has(m.id))throw Error('Invalid invention material');return {id:m.id,quantity:m.quantity};});if(!published.has(r.source)||!published.has(r.target))continue;const list=inventions.get(r.target)??[];list.push({source:r.source,target:r.target,chance:r.chance,copies:r.copies,seconds:r.seconds,materials});inventions.set(r.target,list);}}
 const compression=readCompressionPairs(c.compression,nameMap,published,groups);
 return {release:String(c.release),recipes,names:nameMap,acquisition,groups,volumes,cargoVolumes,capacities,compression,inventions};
}
export function findVariants(c:CurrentCatalog,query:string,limit=24){
 const q=query.trim().toLowerCase();return [...c.recipes].filter(([k,r])=>!q||r.name.toLowerCase().includes(q)||r.blueprintName.toLowerCase().includes(q)||String(r.id)===q||k===q).sort(([,a],[,b])=>Number(!a.name.toLowerCase().startsWith(q))-Number(!b.name.toLowerCase().startsWith(q))||a.name.localeCompare(b.name)||a.blueprintId-b.blueprintId).slice(0,limit);
}
