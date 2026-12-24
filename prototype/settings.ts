import type { Overrides } from './interactions.ts';
export type FacilityRole = 'manufacture'|'reaction'|'reprocess'|'ice';
export type PriceReference = 'jita-buy'|'jita-sell'|'jita-split';
export type Settings = {language:'es'|'en'; inventory:{mode:'auto'|'manual';stationId:string|null;characterIds:string[]|null};facilities:Record<FacilityRole,string|null>;finance:{buyReference:PriceReference;sellReference:PriceReference;unitPrices:Overrides}};
export type PlanIntent = {id:string;name:string;productId:number;runs:number;me:number;te:number;manualPrices:Overrides;state:'saved'|'active';needsReview:boolean};
export function defaultSettings():Settings{return {language:'es',inventory:{mode:'auto',stationId:null,characterIds:null},facilities:{manufacture:null,reaction:null,reprocess:null,ice:null},finance:{buyReference:'jita-buy',sellReference:'jita-buy',unitPrices:{}}};}
const object=(x:unknown):Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const id=(x:unknown):string|null=>typeof x==='string'&&/^[1-9]\d*$/.test(x)&&Number.isSafeInteger(Number(x))?x:null;
const integer=(x:unknown,min:number,max=Number.MAX_SAFE_INTEGER):number|null=>{if(typeof x!=='number'&&(typeof x!=='string'||!/^\d+$/.test(x)))return null;const n=Number(x);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null;};
// A read-only preview, NOT an automatic migration. Unmapped legacy state remains intact.
export function previewLegacy(storage:Pick<Storage,'getItem'>){
  const issues:string[]=[],settings=defaultSettings(),plans:PlanIntent[]=[];
  const read=(key:string):unknown=>{try{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);}catch{issues.push('Unreadable legacy key: '+key);return null;}};
  if(read('jsl.uiLanguage')==='en')settings.language='en';
  const mode=read('jsl.esiInventoryMode626');if(mode==='manual')settings.inventory.mode='manual';
  const station=read('jsl.esiStation632');settings.inventory.stationId=id(station);
  if(station!==null&&station!==''&&!settings.inventory.stationId)issues.push('Inventory station requires review');
  const facilities=object(read('jsl.esiFacilities624'));
  for(const role of Object.keys(settings.facilities) as FacilityRole[]){const selected=object(facilities[role]).station;settings.facilities[role]=id(selected);if(selected&& !settings.facilities[role])issues.push('Facility requires review: '+role);}
  // Legacy account records alone do not prove ESI authorization or selection; leave auto selection unresolved.
  const db=object(read('industry.manager.v2'));
  if(db.plans!==undefined&&!Array.isArray(db.plans))issues.push('Legacy plans malformed');
  const seen=new Set<string>();
  for(const entry of Array.isArray(db.plans)?db.plans:[]){const p=object(entry),data=object(p.data),fields=object(data.fields);
    const productId=integer(data.item,1),runs=integer(fields.runs,1),me=integer(fields.me,0,10),te=integer(fields.te,0,20);
    if(typeof p.id!=='string'||!p.id||seen.has(p.id)||typeof p.name!=='string'||!p.name||productId===null||runs===null||me===null||te===null){issues.push('Legacy plan requires manual review: '+String(p.name??p.id??'unknown'));continue;}
    seen.add(p.id);
    plans.push({id:p.id,name:p.name,productId,runs,me,te,manualPrices:{},state:'saved',needsReview:true});
  }
  // Do not infer historical ownership, price overrides, blueprint choices or active projects.
  if(plans.length)issues.push('Review original plan overrides, recipe choices, PI, costs and history before activating imported plans');
  if(Object.keys(db).length)issues.push('Legacy lots, history and remaining data have not been migrated');
  return {settings,plans,issues,complete:false as const};
}
