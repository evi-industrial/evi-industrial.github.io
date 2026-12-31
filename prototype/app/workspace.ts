import {normalizeIceYieldPpm} from './ice-yield.ts';
import {validateHistory} from './project-history.ts';
import type {ProjectHistory} from './project-history.ts';
import type {EsiSelection} from './useEsi.ts';
import {validateManualStations} from './manual-inventory.ts';
import type {ManualStations} from './manual-inventory.ts';
import {validatePIOptions} from '../pi-optimizer.ts';
import type {PIOptions} from '../pi-optimizer.ts';
import {validateFinance} from './finance.ts';
import type {FinanceSettings} from './finance.ts';
import {availablePlanets,validateSchedule} from '../pi.ts';
import type {PIProfile,PISchedule} from '../pi.ts';
import {parseISK} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
import {allocate} from '../engine.ts';
import {componentPlan,componentLedgerRows} from './component-plan.ts';
import type {ProductionPlan} from '../production.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import {initialDraft,readDraft,storageKey,demandFor,recipeFor} from './model.ts';
import type {Draft} from './model.ts';
import {validateProfile} from './industry-profile.ts';
import type {Profile} from './industry-profile.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
import type {Reference} from '../market.ts';
import type {Overrides} from '../interactions.ts';
export type DemoSettings={accentColor?:string;language:'es'|'en';channel:SaleChannel;stationId:string;inventoryConfirmed:boolean;prices:Overrides;marketMode?:'demo'|'live';livePrices?:Overrides;buyReference?:Reference;sellReference?:Reference;industryProfiles?:Record<string,Profile>;activityProfiles?:Partial<Record<'manufacturing'|'reaction',Profile>>;reactionStation?:string;reprocessingStation?:string;reprocessingTax?:string;piProfiles?:PIProfile[];piSchedule?:PISchedule;piOptions?:PIOptions;iceYieldPpm?:number;iceRich?:boolean;iceRare?:boolean;finance?:FinanceSettings;manualStations?:ManualStations;esiSelection?:EsiSelection;inventoryStationsByScope?:Record<string,string>;guestStationId?:string;productionPilot?:string;productionStation?:string;piCommitted?:Record<string,number>};
export const inventoryScopeKey=(ids:readonly string[]|null)=>ids===null?'all':'ids:'+([...new Set(ids)].sort().join(','));
export function selectInventoryScope(settings:DemoSettings,next:EsiSelection,restore=true):DemoSettings{
 const previous=settings.esiSelection,remembered={...settings.inventoryStationsByScope};
 if(previous?.stationId)remembered[inventoryScopeKey(previous.characterIds)]=previous.stationId;
 const key=inventoryScopeKey(next.characterIds),changed=!previous||inventoryScopeKey(previous.characterIds)!==key;
 const stationId=restore&&changed&&next.stationId===null?remembered[key]??null:next.stationId;
 if(stationId)remembered[key]=stationId;else delete remembered[key];
 return {...settings,guestStationId:previous?settings.guestStationId:settings.stationId,esiSelection:{...next,stationId},inventoryStationsByScope:remembered,marketMode:'live',stationId:stationId??'esi-pending'};
}
export type SavedPlan={id:string;name:string;draft:Draft;active:boolean;updatedAt:number;legacySourceId?:string;needsReview?:boolean};
export type Workspace={version:1;settings:DemoSettings;draft:Draft;selectedId:string|null;plans:SavedPlan[];history?:ProjectHistory};
export const workspaceKey='eim.development.workspace.v1';
export function defaults(draft:Draft=initialDraft):Workspace{return {version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{16274:'120.00'}},draft,selectedId:null,plans:[]};}
export function freshWorkspace():Workspace{return {version:1,settings:{language:'es',channel:'private-contract',stationId:'demo-empty',inventoryConfirmed:false,prices:{},marketMode:'live'},draft:{blank:true,runs:1,me:0,te:0,manual:{}},selectedId:null,plans:[]};}
const channels:SaleChannel[]=['private-contract','instant-market','market-order','direct'];
const validateDraft=(v:unknown,c?:CurrentCatalog)=>readDraft({getItem:key=>key===storageKey?JSON.stringify(v):null},c);
function validatePrices(v:unknown,c?:CurrentCatalog):Overrides{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid settings prices');
 const prices:Overrides={};for(const [k,x] of Object.entries(v)){const id=Number(k);if(!Number.isSafeInteger(id)||id<=0||String(id)!==k||(c&&!c.names.has(id))||typeof x!=='string')throw Error('Invalid price');parseISK(x);prices[id]=x;}return prices;
}
export function readWorkspace(storage:Pick<Storage,'getItem'>,c?:CurrentCatalog):Workspace{
 const raw=storage.getItem(workspaceKey);
 if(raw===null)return storage.getItem(storageKey)===null?freshWorkspace():defaults(readDraft(storage,c));
 const w=JSON.parse(raw) as Workspace;
 if(w.version!==1||!w.settings||!['es','en'].includes(w.settings.language)||!channels.includes(w.settings.channel)||typeof w.settings.stationId!=='string'||typeof w.settings.inventoryConfirmed!=='boolean'||!Array.isArray(w.plans))throw Error('Invalid workspace');
 if(w.settings.accentColor!==undefined&&(typeof w.settings.accentColor!=='string'||!/^#[0-9a-f]{6}$/i.test(w.settings.accentColor)))throw Error('Invalid accent color');
 const manualStations=w.settings.manualStations===undefined?undefined:validateManualStations(w.settings.manualStations);
 const isGuest=(id:string)=>['demo','demo-empty'].includes(id)||Boolean(manualStations?.[id]);
 if(w.settings.guestStationId!==undefined&&(typeof w.settings.guestStationId!=='string'||!isGuest(w.settings.guestStationId)))throw Error('Unknown guest station');
 if(w.settings.esiSelection!==undefined){const e=w.settings.esiSelection,validId=(id:unknown)=>typeof id==='string'&&/^[1-9]\d*$/.test(id)&&Number.isSafeInteger(Number(id));if(!e||!(e.stationId===null||validId(e.stationId))||!(e.characterIds===null||(Array.isArray(e.characterIds)&&e.characterIds.every(validId)&&new Set(e.characterIds).size===e.characterIds.length))||w.settings.stationId!==(e.stationId??'esi-pending'))throw Error('Invalid ESI selection');}
 else if(!isGuest(w.settings.stationId))throw Error('Unknown inventory station');
 if(w.settings.inventoryStationsByScope!==undefined){const v=w.settings.inventoryStationsByScope,valid=(id:string)=>/^[1-9]\d*$/.test(id)&&Number.isSafeInteger(Number(id));if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>1000)throw Error('Invalid inventory station preferences');for(const [key,id] of Object.entries(v)){if(typeof id!=='string'||!valid(id)||!(key==='all'||key.startsWith('ids:')&&key.slice(4).split(',').every(valid)&&inventoryScopeKey(key.slice(4).split(','))===key))throw Error('Invalid inventory station preference');}}
 for(const id of [w.settings.productionPilot,w.settings.productionStation,w.settings.reactionStation,w.settings.reprocessingStation])if(id!==undefined&&(typeof id!=='string'||! /^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))))throw Error('Invalid production selection');
 if(w.settings.piCommitted!==undefined){if(!w.settings.piCommitted||typeof w.settings.piCommitted!=='object'||Array.isArray(w.settings.piCommitted))throw Error('Invalid PI commitments');for(const [id,n] of Object.entries(w.settings.piCommitted))if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))||!Number.isInteger(n)||n<0||n>6)throw Error('Invalid PI commitment');}
 const history=w.history===undefined?undefined:validateHistory(w.history);
 const allowed=['jita-buy','jita-sell','jita-split','fiko-split'];
 if(w.settings.marketMode!==undefined&&!['demo','live'].includes(w.settings.marketMode))throw Error('Invalid market mode');
 if([w.settings.buyReference,w.settings.sellReference].some(x=>x!==undefined&&!allowed.includes(x)))throw Error('Invalid market reference');
 const profiles:Record<string,Profile>={};if(w.settings.industryProfiles!==undefined){if(!w.settings.industryProfiles||typeof w.settings.industryProfiles!=='object'||Array.isArray(w.settings.industryProfiles))throw Error('Invalid profiles');for(const [key,p] of Object.entries(w.settings.industryProfiles)){if(!/^\d+:[mr]:\d+$/.test(key)||(c&&!c.recipes.has(key)))throw Error('Unknown profile recipe');profiles[key]=validateProfile(p);}}
 if(w.settings.activityProfiles!==undefined){const v=w.settings.activityProfiles;if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['manufacturing','reaction'].includes(k)))throw Error('Invalid activity profiles');for(const p of Object.values(v))validateProfile(p);}
 if(w.settings.reprocessingTax!==undefined){const v=Number(w.settings.reprocessingTax);if(typeof w.settings.reprocessingTax!=='string'||!/^\d+(\.\d{1,4})?$/.test(w.settings.reprocessingTax)||!Number.isFinite(v)||v<0||v>100)throw Error('Invalid reprocessing tax');}
 if(w.settings.finance!==undefined)validateFinance(w.settings.finance);
 if(w.settings.piProfiles!==undefined){if(!Array.isArray(w.settings.piProfiles))throw Error('Invalid PI profiles');availablePlanets(w.settings.piProfiles);}
 if(w.settings.piSchedule!==undefined)validateSchedule(w.settings.piSchedule);
 if(w.settings.piOptions!==undefined)validatePIOptions(w.settings.piOptions);
 if(w.settings.iceYieldPpm!==undefined)w.settings.iceYieldPpm=normalizeIceYieldPpm(w.settings.iceYieldPpm);
 if([w.settings.iceRich,w.settings.iceRare].some(x=>x!==undefined&&typeof x!=='boolean'))throw Error('Invalid ice options');
 const seen=new Set<string>();const plans=w.plans.map(p=>{
  if(typeof p.id!=='string'||!p.id||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||typeof p.active!=='boolean'||!Number.isFinite(p.updatedAt))throw Error('Invalid saved plan');
  if(p.legacySourceId!==undefined&&(typeof p.legacySourceId!=='string'||!p.legacySourceId)||p.needsReview!==undefined&&typeof p.needsReview!=='boolean'||p.active&&p.needsReview)throw Error('Invalid legacy plan review state');
  seen.add(p.id);const draft=validateDraft(p.draft,c);if(draft.blank)throw Error('Blank saved plan');return {...p,draft};
 });
 if(w.selectedId!==null&&!seen.has(w.selectedId))throw Error('Unknown selected plan');
 return {version:1,settings:{...w.settings,prices:validatePrices(w.settings.prices,c),...(manualStations===undefined?{}:{manualStations}),...(w.settings.industryProfiles===undefined?{}:{industryProfiles:profiles}),...(w.settings.livePrices===undefined?{}:{livePrices:validatePrices(w.settings.livePrices,c)})},draft:validateDraft(w.draft,c),selectedId:w.selectedId,plans,...(history===undefined?{}:{history})};
}
export function savePlan(w:Workspace,name:string,id:string,now:number,start=false):Workspace{
 if(w.draft.blank)throw Error('Choose product first');
 const clean=name.trim();if(!clean||clean.length>100||!id||!Number.isFinite(now))throw Error('Invalid plan name');
 const index=w.plans.findIndex(p=>p.id===w.selectedId);
 if(index<0&&w.plans.some(p=>p.id===id))throw Error('Duplicate plan');
 if(start&&index>=0&&w.plans[index].needsReview)throw Error('Legacy plan needs review');
 const p:SavedPlan={...(index>=0?w.plans[index]:{}),id:index<0?id:w.plans[index].id,name:clean,draft:structuredClone(w.draft),active:start||(index>=0&&w.plans[index].active),updatedAt:now};
 const plans=[...w.plans];if(index<0)plans.push(p);else plans[index]=p;
 return {...w,selectedId:p.id,plans};
}
export function openPlan(w:Workspace,id:string):Workspace{
 const p=w.plans.find(p=>p.id===id);if(!p)throw Error('Unknown plan');
 return {...w,selectedId:p.id,draft:structuredClone(p.draft)};
}
type Allocation={id:string;rows:Requirement[];graph?:ProductionPlan};
function allocations(w:Workspace,inventory:Inventory,entries:readonly {id:string;draft:Draft}[],c?:CurrentCatalog):Allocation[]{
 const quantities={...inventory.quantities};const results:Allocation[]=[];
 for(const entry of entries){const d=entry.draft,scope={...inventory,quantities},profile=w.settings.industryProfiles?.[d.recipeKey??defaultRecipeKey];
  let rows:Requirement[],graph:ProductionPlan|undefined;
  if(d.components?.length){
   if(!c)throw Error('Component catalog unavailable');
   try{graph=componentPlan(c,recipeFor(d,c),d,w.settings.industryProfiles??{},scope,w.settings.stationId);}catch{graph={status:'unknown',jobs:[],purchases:[],owned:[],surplus:[],copy:null};}
   // An unresolved higher priority graph cannot safely release its potentially needed stock to later projects.
   if(graph.status==='unknown')inventory={...inventory,status:'unknown'};
   rows=graph.status==='confirmed'?componentLedgerRows(graph):allocate(demandFor(d,c,profile),{...scope,status:'unknown'},w.settings.stationId);
  }else rows=allocate(demandFor(d,c,profile),scope,w.settings.stationId);
  for(const row of rows)if(row.available!==null){quantities[row.id]=(quantities[row.id]??0)-row.available;if(quantities[row.id]<0)throw Error('Shared stock exceeded');}
  results.push({id:entry.id,rows,...(graph?{graph}:{})});
 }
 return results;
}
// A single hypothetical scenario drives material and blueprint reservations in Design.
export function draftScenario(w:Workspace,inventory:Inventory,c?:CurrentCatalog){
 const draftId=w.selectedId??'__draft__';
 const entries=w.plans.filter(p=>p.active).map(p=>({id:p.id,draft:p.id===w.selectedId?w.draft:p.draft}));
 if(!w.draft.blank&&!entries.some(p=>p.id===draftId))entries.push({id:draftId,draft:w.draft});
 const results=allocations(w,inventory,entries,c);
 return {draftId,entries,results,selected:results.find(p=>p.id===draftId)??{id:draftId,rows:[]}};
}
export function draftDetails(w:Workspace,inventory:Inventory,c?:CurrentCatalog):Allocation{
 return draftScenario(w,inventory,c).selected;
}
export function draftAllocation(w:Workspace,inventory:Inventory,c?:CurrentCatalog):Requirement[]{return draftDetails(w,inventory,c).rows;}
export function activeAllocations(w:Workspace,inventory:Inventory,c?:CurrentCatalog){
 return allocations(w,inventory,w.plans.filter(p=>p.active),c);
}

export function setProjectActive(w:Workspace,id:string,active:boolean):Workspace{
 const p=w.plans.find(p=>p.id===id);if(!p||active&&p.needsReview)throw Error('Invalid activation');
 if(p.active===active)return w;
 return {...w,plans:w.plans.map(p=>p.id===id?{...p,active}:p)};
}
export function movePriority(w:Workspace,id:string,direction:-1|1):Workspace{
 const active=w.plans.filter(p=>p.active),i=active.findIndex(p=>p.id===id),j=i+direction;
 if(i<0||j<0||j>=active.length)return w;
 const plans=[...w.plans],a=plans.findIndex(p=>p.id===id),b=plans.findIndex(p=>p.id===active[j].id);
 [plans[a],plans[b]]=[plans[b],plans[a]];return {...w,plans};
}
