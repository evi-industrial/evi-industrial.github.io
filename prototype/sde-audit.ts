// Read-only current CCP blueprint audit. Does not overwrite the extracted baseline.
import {readFileSync} from 'node:fs';
const origin='https://sde.evetech.net';
const latest=origin+'/tranquility/latest/';
const legacy=JSON.parse(readFileSync(new URL('./catalog/recipes.json',import.meta.url),'utf8')) as Record<string,{bp:number;a:string;out:number;m:number[][];t:number}>;
const response=await fetch(latest,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw Error('CCP release manifest HTTP '+response.status);
const manifest=await response.json();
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
