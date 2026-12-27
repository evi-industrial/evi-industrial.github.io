// Read-only current CCP blueprint audit. Does not overwrite the extracted baseline.
import {readFileSync,writeFileSync} from 'node:fs';
const origin='https://sde.evetech.net';
const pinned=process.argv.find(x=>x.startsWith('--release='))?.slice(10);
if(pinned&&!/^\d{8}T\d{6}Z$/.test(pinned))throw Error('Invalid release argument');
const latest=origin+'/tranquility/'+(pinned??'latest')+'/';
const legacy=JSON.parse(readFileSync(new URL('./catalog/recipes.json',import.meta.url),'utf8')) as Record<string,{bp:number;a:string;out:number;m:number[][];t:number}>;
const response=await fetch(latest,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw Error('CCP release manifest HTTP '+response.status);
const manifest=await response.json();
if(pinned&&manifest.release!==pinned)throw Error('Requested release differs from manifest');
const release=new URL(response.url);
if(release.origin!==origin||!/^\/tranquility\/\d{8}T\d{6}Z\/$/.test(release.pathname))throw Error('Unpinned or untrusted release URL: '+release.href);
const table=manifest.tables?.blueprints??(Array.isArray(manifest.tables)?manifest.tables.find((x:Record<string,unknown>)=>x.name==='blueprints'||x.table==='blueprints'):undefined);
const path=table?.jsonl?.url;if(typeof path!=='string')throw Error('Blueprint JSONL link absent');
const url=new URL(path,release);
if(url.origin!==origin||!url.pathname.startsWith(release.pathname)||!url.pathname.endsWith('/blueprints.jsonl'))throw Error('Unpinned blueprint table');
// This is public static data, not an authenticated ESI request. CCP may redirect its pinned table to a CDN.
const data=await fetch(url,{redirect:'follow',credentials:'omit',signal:AbortSignal.timeout(90000)});
if(new URL(data.url).protocol!=='https:')throw Error('Insecure table response');
if(!data.ok)throw Error('Blueprint table HTTP '+data.status);
const rows=(await data.text()).trim().split(/\r?\n/).map(line=>JSON.parse(line));
type Recipe={bp:number;a:string;out:number;m:number[][];t:number;bpc?:number};
const int=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const all=new Map<string,Recipe>(),products=new Set<number>();let skipped=0,zeroDuration=0;
for(const r of rows){
 const bp=r.blueprintTypeID;
 if(!int(bp))throw Error('Unexpected blueprint record key');
 for(const [key,a] of [['manufacturing','m'],['reaction','r']] as const){
  const x=r.activities?.[key];if(!x||!x.products?.length)continue;
  if(x.products.length!==1){skipped++;continue;}
  const p=x.products[0];
  if(int(p.typeID)&&int(p.quantity)&&x.time===0){zeroDuration++;continue;}
  if(!int(p.typeID)||!int(p.quantity)||!int(x.time))throw Error('Unexpected activity product schema: '+JSON.stringify({bp,key,product:p,time:x.time,activityKeys:Object.keys(x)}));
  const materials=x.materials??[];
  if(!Array.isArray(materials)||materials.some((m:Record<string,unknown>)=>!int(m.typeID)||!int(m.quantity)))throw Error('Unexpected activity materials schema: '+JSON.stringify({bp,key,example:materials.find((m:Record<string,unknown>)=>!int(m.typeID)||!int(m.quantity))}));
  const id=[bp,a,p.typeID].join(':');if(all.has(id))throw Error('Duplicate activity key');
  all.set(id,{bp,a,out:p.quantity,m:materials.map((m:{typeID:number;quantity:number})=>[m.typeID,m.quantity]),t:x.time,...(a==='m'&&int(r.maxProductionLimit)?{bpc:r.maxProductionLimit}:{})});products.add(p.typeID);
 }
}
if(all.size<3000)throw Error('Unexpectedly small blueprint table');
const normalized=(x:Recipe)=>JSON.stringify({out:x.out,t:x.t,m:[...x.m].sort((a,b)=>a[0]-b[0])});
let unchanged=0;const missing:number[]=[],changed:number[]=[];
for(const [id,r] of Object.entries(legacy)){const current=all.get([r.bp,r.a,id].join(':'));if(!current)missing.push(Number(id));else if(normalized(current)!==normalized(r))changed.push(Number(id));else unchanged++;}
const newlySeen=[...products].filter(id=>!Object.hasOwn(legacy,id));
const fuel=all.get('4315:m:4247'),rifter=all.get('691:m:587');
console.log(JSON.stringify({release:release.pathname,reportedRelease:manifest.release??null,build:manifest.build??manifest.buildNumber??null,tableVersion:table.version??null,blueprints:rows.length,singleOutputActivities:all.size,skippedMultipleOutputs:skipped,skippedZeroDuration:zeroDuration,legacyRecipes:Object.keys(legacy).length,unchanged,changed:changed.length,missing:missing.length,productIdsNotInLegacy:newlySeen.length,changedExamples:changed.slice(0,20),missingExamples:missing.slice(0,20),fuelMatches:!!fuel&&normalized(fuel)===normalized(legacy['4247']),rifterMatches:!!rifter&&normalized(rifter)===normalized(legacy['587'])}));

if(process.argv.includes('--candidate')){
 const typesTable=manifest.tables?.types??(Array.isArray(manifest.tables)?manifest.tables.find((x:Record<string,unknown>)=>x.name==='types'||x.table==='types'):undefined);
 if(typeof typesTable?.jsonl?.url!=='string')throw Error('Type JSONL link absent');
 const typesUrl=new URL(typesTable.jsonl.url,release);
 if(typesUrl.origin!==origin||!typesUrl.pathname.startsWith(release.pathname)||!typesUrl.pathname.endsWith('/types.jsonl'))throw Error('Unpinned type table');
 const typeResponse=await fetch(typesUrl,{redirect:'follow',credentials:'omit',signal:AbortSignal.timeout(90000)});
 if(!typeResponse.ok||new URL(typeResponse.url).protocol!=='https:')throw Error('Invalid type table response');
 const types=(await typeResponse.text()).trim().split(/\r?\n/).map(line=>JSON.parse(line));
 const ids=new Set<number>();const variants=[...all.entries()].map(([key,r])=>{const productId=Number(key.split(':')[2]);ids.add(productId);ids.add(r.bp);for(const [id] of r.m)ids.add(id);return {productId,...r};});
 const loadTable=async(name:string)=>{
  const table=manifest.tables?.[name]??(Array.isArray(manifest.tables)?manifest.tables.find((x:Record<string,unknown>)=>x.name===name||x.table===name):undefined);
  if(typeof table?.jsonl?.url!=='string')throw Error('Missing table '+name);
  const u=new URL(table.jsonl.url,release);if(u.origin!==origin||!u.pathname.startsWith(release.pathname)||!u.pathname.endsWith('/'+name+'.jsonl'))throw Error('Unpinned table '+name);
  const res=await fetch(u,{redirect:'follow',credentials:'omit',signal:AbortSignal.timeout(90000)});if(!res.ok||new URL(res.url).protocol!=='https:')throw Error('Table fetch failed '+name);
  return {version:table.version??null,rows:(await res.text()).trim().split(/\r?\n/).map(line=>JSON.parse(line))};
 };
 const groupTable=await loadTable('groups');
 const groupNames=new Map<number,string>(groupTable.rows.flatMap(r=>int(r.groupID??r._key)&&typeof r.name?.en==='string'?[[r.groupID??r._key,r.name.en]]:[]));
 const inventions:{source:number;target:number;chance:number;copies:number;seconds:number;materials:{id:number;quantity:number}[]}[]=[];
 for(const r of rows){const x=r.activities?.invention;if(!x||!Array.isArray(x.products)||!Array.isArray(x.materials)||!int(x.time))continue;
  if(x.materials.some((m:Record<string,unknown>)=>!int(m.typeID)||!int(m.quantity)))continue;
  for(const p of x.products){if(!int(p.typeID)||!int(p.quantity)||typeof p.probability!=='number'||!Number.isFinite(p.probability)||p.probability<=0||p.probability>1)continue;
   const materials=x.materials.map((m:{typeID:number;quantity:number})=>({id:m.typeID,quantity:m.quantity}));ids.add(r.blueprintTypeID);ids.add(p.typeID);for(const m of materials)ids.add(m.id);
   inventions.push({source:r.blueprintTypeID,target:p.typeID,chance:p.probability,copies:p.quantity,seconds:x.time,materials});
  }
 }
 const pi=await loadTable('planetSchematics');
 const ice=await loadTable('typeMaterials');
 const planetary=pi.rows.map(r=>{
  const id=r.schematicID??r._key; if(!int(id)||!int(r.cycleTime)||!Array.isArray(r.types))throw Error('Unknown PI schematic schema: '+JSON.stringify(r).slice(0,500));
  const entries=r.types.map((t:Record<string,unknown>)=>({id:t.typeID??t._key,quantity:t.quantity,input:t.isInput}));
  if(entries.some((t:{id:unknown;quantity:unknown;input:unknown})=>!int(t.id)||!int(t.quantity)||typeof t.input!=='boolean'))throw Error('Invalid PI schematic types '+id);
  const outputs=entries.filter((t:{input:boolean})=>!t.input),inputs=entries.filter((t:{input:boolean})=>t.input);if(outputs.length!==1||!inputs.length)throw Error('Unsupported PI schematic '+id);
  for(const t of entries)ids.add(t.id);
  return {id,seconds:r.cycleTime,output:{id:outputs[0].id,quantity:outputs[0].quantity},inputs:inputs.map((t:{id:number;quantity:number})=>({id:t.id,quantity:t.quantity}))};
 });
 const iceIds=[16262,16263,16264,16265,17975,17976,17977,17978,16266,16267,16268,16269];
 const iceMaterials=ice.rows.filter(r=>iceIds.includes(r.typeID??r._key)).map(r=>{
  const id=r.typeID??r._key;
  if(!Array.isArray(r.materials)||r.materials.some((m:Record<string,unknown>)=>!int(m.materialTypeID)||!int(m.quantity)))throw Error('Invalid ice materials '+id);
  ids.add(id);for(const m of r.materials)ids.add(m.materialTypeID);
  return {id,materials:r.materials.map((m:{materialTypeID:number;quantity:number})=>({id:m.materialTypeID,quantity:m.quantity}))};
 });
 if(iceMaterials.length!==iceIds.length||planetary.length<68)throw Error('Incomplete acquisition data');
 // Identify published 1:1 modern compressed reprocessing equivalents from the same pinned SDE.
 const publishedTypes=types.filter(r=>r.published===true&&int(r.typeID)&&typeof r.name?.en==='string');
 const typeByName=new Map<string,typeof types[number]>(publishedTypes.map(r=>[r.name.en,r]));
 const materialById=new Map(ice.rows.map(r=>[r.typeID??r._key,r.materials]));
 const signature=(id:number)=>{const m=materialById.get(id);return Array.isArray(m)&&m.length?JSON.stringify(m.map((x:{materialTypeID:number;quantity:number})=>[x.materialTypeID,x.quantity]).sort((a:number[],b:number[])=>a[0]-b[0])):null;};
 const compression:{raw:number;compressed:number}[]=[];
 for(const raw of publishedTypes){if(/^(Compressed|Ancient|Batch) /.test(raw.name.en))continue;const packed=typeByName.get('Compressed '+raw.name.en);if(!packed||raw.groupID!==packed.groupID||!int(raw.portionSize)||raw.portionSize!==packed.portionSize||!(packed.volume<raw.volume))continue;const sig=signature(raw.typeID);if(!sig||sig!==signature(packed.typeID))continue;ids.add(raw.typeID);ids.add(packed.typeID);compression.push({raw:raw.typeID,compressed:packed.typeID});}
 if(iceIds.some(id=>!compression.some(p=>p.raw===id)))throw Error('Missing modern 1:1 compressed ice equivalent');
 const names:Record<number,{name:string;published:boolean|null;group?:string;volume?:number;capacity?:number;repackable?:boolean;packagedVolume?:number}>={};
 for(const record of types){
  if(!ids.has(record.typeID)&&!(typeof record.name?.en==='string'&&/ (Command Center|Extractor Control Unit|Industry Facility|High-Tech Production Plant|Launchpad|Storage Facility)$/.test(record.name.en)))continue;
  if(Object.hasOwn(names,record.typeID)||typeof record.name?.en!=='string'||!record.name.en)throw Error('Invalid referenced type '+record.typeID);
  names[record.typeID]={name:record.name.en,published:typeof record.published==='boolean'?record.published:null,group:groupNames.get(record.groupID),...(typeof record.volume==='number'&&Number.isFinite(record.volume)&&record.volume>=0?{volume:record.volume}:{}),...(typeof record.capacity==='number'&&Number.isFinite(record.capacity)&&record.capacity>0?{capacity:record.capacity}:{}),...(record.isRepackable===true?{repackable:true}:{}),...(typeof record.packagedVolume==='number'&&Number.isFinite(record.packagedVolume)&&record.packagedVolume>=0?{packagedVolume:record.packagedVolume}:{})};
 }
 const missingNames=[...ids].filter(id=>!Object.hasOwn(names,id));
 const quarantined=variants.filter(r=>[r.productId,r.bp,...r.m.map(m=>m[0])].some(id=>!Object.hasOwn(names,id)));
 const usable=variants.filter(r=>[r.productId,r.bp,...r.m.map(m=>m[0])].every(id=>Object.hasOwn(names,id)));
 if(!usable.length||!usable.some(r=>r.productId===4247))throw Error('Incomplete type table: baseline product unavailable');
 const candidate={schemaVersion:1,status:'candidate-not-activated',release:release.pathname,build:manifest.build??manifest.buildNumber??null,blueprintTableVersion:table.version??null,typeTableVersion:typesTable.version??null,variants:usable,names,planetary,iceMaterials,compression,inventions:inventions.filter(r=>[r.source,r.target,...r.materials.map(m=>m.id)].every(id=>names[id])),planetaryTableVersion:pi.version,iceTableVersion:ice.version,quarantine:{missingTypeIds:missingNames,variants:quarantined},excluded:{multipleOutputs:skipped,zeroDuration}};
 if([...planetary.flatMap(r=>[r.output.id,...r.inputs.map((i:{id:number})=>i.id)]),...iceMaterials.flatMap(r=>[r.id,...r.materials.map((i:{id:number})=>i.id)])].some(id=>!names[id]))throw Error('Acquisition type names missing');
 const output=process.argv.find(x=>x.startsWith('--output='))?.slice(9)??'catalog-candidate.json';
 writeFileSync(output,JSON.stringify(candidate)+'\n',{flag:'wx'});
 console.log(JSON.stringify({planetarySchematics:planetary.length,iceTypes:iceMaterials.length,candidateVariants:usable.length,quarantinedVariants:quarantined.length,missingTypeIds:missingNames.length,referencedTypes:ids.size,publishedProductVariants:usable.filter(r=>names[r.productId].published===true&&names[r.bp].published===true).length,unknownPublication:usable.filter(r=>names[r.productId].published===null||names[r.bp].published===null).length}));
}
