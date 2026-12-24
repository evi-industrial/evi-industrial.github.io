import type {Recipe} from './engine.ts';
export type IndustrialRecipe=Recipe & {name:string;blueprintName:string;activity:'manufacturing'|'reaction';baseSeconds:number;legacyCopyRuns:number|null};
export type Catalog={version:string;recipes:ReadonlyMap<number,IndustrialRecipe>;names:ReadonlyMap<number,string>};
const int=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid catalog object');return v as Record<string,unknown>;};
export function readCatalog(rawRecipes:unknown,rawNames:unknown,version:string):Catalog{
 if(!version.trim())throw Error('Catalog version required');
 const names=new Map<number,string>();for(const [key,value] of Object.entries(object(rawNames))){const id=Number(key);if(!int(id)||String(id)!==key||!Array.isArray(value)||typeof value[0]!=='string'||!value[0])throw Error('Invalid catalog name '+key);names.set(id,value[0]);}
 const name=(id:number)=>{const n=names.get(id);if(!n)throw Error('Missing item '+id);return n;};
 const recipes=new Map<number,IndustrialRecipe>();
 for(const [key,value] of Object.entries(object(rawRecipes))){
  const id=Number(key),r=object(value);
  if(!int(id)||String(id)!==key||!int(r.bp)||!int(r.out)||!int(r.t)||!['m','r'].includes(String(r.a))||!Array.isArray(r.m)||(r.bpc!==undefined&&!int(r.bpc)))throw Error('Invalid recipe '+key);
  const seen=new Set<number>();
  const materials=r.m.map((pair:unknown)=>{if(!Array.isArray(pair)||pair.length!==2||!int(pair[0])||!int(pair[1])||seen.has(pair[0]))throw Error('Invalid material in '+key);seen.add(pair[0]);return {id:pair[0],name:name(pair[0]),quantity:pair[1]};});
  recipes.set(id,{id,name:name(id),blueprintId:r.bp,blueprintName:name(r.bp),output:r.out,baseSeconds:r.t,activity:r.a==='r'?'reaction':'manufacturing',materials,legacyCopyRuns:typeof r.bpc==='number'?r.bpc:null});
 }
 return {version,recipes,names};
}
export function searchRecipes(catalog:Catalog,query:string,limit=30):IndustrialRecipe[]{
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw RangeError('Invalid search limit');
 const q=query.trim().toLowerCase();
 return [...catalog.recipes.values()].filter(r=>!q||r.name.toLowerCase().includes(q)||String(r.id)===q).sort((a,b)=>Number(!a.name.toLowerCase().startsWith(q))-Number(!b.name.toLowerCase().startsWith(q))||a.name.localeCompare(b.name)||a.id-b.id).slice(0,limit);
}
