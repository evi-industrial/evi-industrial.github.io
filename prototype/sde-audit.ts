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
type Recipe={bp:number;a:string;out:number;m:number[][];t:number};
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
  all.set(id,{bp,a,out:p.quantity,m:materials.map((m:{typeID:number;quantity:number})=>[m.typeID,m.quantity]),t:x.time});products.add(p.typeID);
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
 const names:Record<number,{name:string;published:boolean|null}>={};
 for(const record of types){
  if(!ids.has(record.typeID))continue;
  if(Object.hasOwn(names,record.typeID)||typeof record.name?.en!=='string'||!record.name.en)throw Error('Invalid referenced type '+record.typeID);
  names[record.typeID]={name:record.name.en,published:typeof record.published==='boolean'?record.published:null};
 }
 const missingNames=[...ids].filter(id=>!Object.hasOwn(names,id));
 const quarantined=variants.filter(r=>[r.productId,r.bp,...r.m.map(m=>m[0])].some(id=>!Object.hasOwn(names,id)));
 const usable=variants.filter(r=>[r.productId,r.bp,...r.m.map(m=>m[0])].every(id=>Object.hasOwn(names,id)));
 if(!usable.length||!usable.some(r=>r.productId===4247))throw Error('Incomplete type table: baseline product unavailable');
 const candidate={schemaVersion:1,status:'candidate-not-activated',release:release.pathname,build:manifest.build??manifest.buildNumber??null,blueprintTableVersion:table.version??null,typeTableVersion:typesTable.version??null,variants:usable,names,quarantine:{missingTypeIds:missingNames,variants:quarantined},excluded:{multipleOutputs:skipped,zeroDuration}};
 const output=process.argv.find(x=>x.startsWith('--output='))?.slice(9)??'catalog-candidate.json';
 writeFileSync(output,JSON.stringify(candidate)+'\n',{flag:'wx'});
 console.log(JSON.stringify({candidateVariants:usable.length,quarantinedVariants:quarantined.length,missingTypeIds:missingNames.length,referencedTypes:ids.size,publishedProductVariants:usable.filter(r=>names[r.productId].published===true&&names[r.bp].published===true).length,unknownPublication:usable.filter(r=>names[r.productId].published===null||names[r.bp].published===null).length}));
}
