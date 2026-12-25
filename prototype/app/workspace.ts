import {parseISK} from '../interactions.ts';
import type {Inventory,SaleChannel,Requirement} from '../engine.ts';
import {reserveProjects} from '../reservations.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
import {initialDraft,readDraft,storageKey,demandFor} from './model.ts';
import type {Draft} from './model.ts';
import {validateProfile} from './industry-profile.ts';
import type {Profile} from './industry-profile.ts';
import {defaultRecipeKey} from '../current-catalog.ts';
import type {Reference} from '../market.ts';
import type {Overrides} from '../interactions.ts';
export type DemoSettings={language:'es'|'en';channel:SaleChannel;stationId:string;inventoryConfirmed:boolean;prices:Overrides;marketMode?:'demo'|'live';livePrices?:Overrides;buyReference?:Reference;sellReference?:Reference;industryProfiles?:Record<string,Profile>};
export type SavedPlan={id:string;name:string;draft:Draft;active:boolean;updatedAt:number};
export type Workspace={version:1;settings:DemoSettings;draft:Draft;selectedId:string|null;plans:SavedPlan[]};
export const workspaceKey='eim.development.workspace.v1';
export function defaults(draft:Draft=initialDraft):Workspace{return {version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{16274:'120.00'}},draft,selectedId:null,plans:[]};}
const channels:SaleChannel[]=['private-contract','instant-market','market-order','direct'];
const validateDraft=(v:unknown,c?:CurrentCatalog)=>readDraft({getItem:key=>key===storageKey?JSON.stringify(v):null},c);
function validatePrices(v:unknown,c?:CurrentCatalog):Overrides{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid settings prices');
 const prices:Overrides={};for(const [k,x] of Object.entries(v)){const id=Number(k);if(!Number.isSafeInteger(id)||id<=0||String(id)!==k||(c&&!c.names.has(id))||typeof x!=='string')throw Error('Invalid price');parseISK(x);prices[id]=x;}return prices;
}
export function readWorkspace(storage:Pick<Storage,'getItem'>,c?:CurrentCatalog):Workspace{
 const raw=storage.getItem(workspaceKey);
 if(raw===null)return defaults(readDraft(storage,c));
 const w=JSON.parse(raw) as Workspace;
 if(w.version!==1||!w.settings||!['es','en'].includes(w.settings.language)||!channels.includes(w.settings.channel)||!['demo','demo-empty'].includes(w.settings.stationId)||typeof w.settings.inventoryConfirmed!=='boolean'||!Array.isArray(w.plans))throw Error('Invalid workspace');
 const allowed=['jita-buy','jita-sell','jita-split'];
 if(w.settings.marketMode!==undefined&&!['demo','live'].includes(w.settings.marketMode))throw Error('Invalid market mode');
 if([w.settings.buyReference,w.settings.sellReference].some(x=>x!==undefined&&!allowed.includes(x)))throw Error('Invalid market reference');
 const profiles:Record<string,Profile>={};if(w.settings.industryProfiles!==undefined){if(!w.settings.industryProfiles||typeof w.settings.industryProfiles!=='object'||Array.isArray(w.settings.industryProfiles))throw Error('Invalid profiles');for(const [key,p] of Object.entries(w.settings.industryProfiles)){if(!/^\d+:[mr]:\d+$/.test(key)||(c&&!c.recipes.has(key)))throw Error('Unknown profile recipe');profiles[key]=validateProfile(p);}}
 const seen=new Set<string>();const plans=w.plans.map(p=>{
  if(typeof p.id!=='string'||!p.id||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||typeof p.active!=='boolean'||!Number.isFinite(p.updatedAt))throw Error('Invalid saved plan');
  seen.add(p.id);return {...p,draft:validateDraft(p.draft,c)};
 });
 if(w.selectedId!==null&&!seen.has(w.selectedId))throw Error('Unknown selected plan');
 return {version:1,settings:{...w.settings,prices:validatePrices(w.settings.prices,c),...(w.settings.industryProfiles===undefined?{}:{industryProfiles:profiles}),...(w.settings.livePrices===undefined?{}:{livePrices:validatePrices(w.settings.livePrices,c)})},draft:validateDraft(w.draft,c),selectedId:w.selectedId,plans};
}
export function savePlan(w:Workspace,name:string,id:string,now:number,start=false):Workspace{
 const clean=name.trim();if(!clean||clean.length>100||!id||!Number.isFinite(now))throw Error('Invalid plan name');
 const index=w.plans.findIndex(p=>p.id===w.selectedId);
 if(index<0&&w.plans.some(p=>p.id===id))throw Error('Duplicate plan');
 const p:SavedPlan={id:index<0?id:w.plans[index].id,name:clean,draft:structuredClone(w.draft),active:start||(index>=0&&w.plans[index].active),updatedAt:now};
 const plans=[...w.plans];if(index<0)plans.push(p);else plans[index]=p;
 return {...w,selectedId:p.id,plans};
}
export function openPlan(w:Workspace,id:string):Workspace{
 const p=w.plans.find(p=>p.id===id);if(!p)throw Error('Unknown plan');
 return {...w,selectedId:p.id,draft:structuredClone(p.draft)};
}
export function draftAllocation(w:Workspace,inventory:Inventory,c?:CurrentCatalog):Requirement[]{
 // Draft preview consumes only the stock remaining after existing active commitments.
 // If editing an active plan, use its existing priority position; do not mutate saved intent.
 const draftId=w.selectedId??'__draft__';
 const active=w.plans.filter(p=>p.active);
 const demands=active.map(p=>({id:p.id,materials:demandFor(p.id===w.selectedId?w.draft:p.draft,c,w.settings.industryProfiles?.[(p.id===w.selectedId?w.draft:p.draft).recipeKey??defaultRecipeKey])}));
 if(!demands.some(p=>p.id===draftId))demands.push({id:draftId,materials:demandFor(w.draft,c,w.settings.industryProfiles?.[w.draft.recipeKey??defaultRecipeKey])});
 return reserveProjects(demands,inventory,w.settings.stationId).find(p=>p.id===draftId)!.rows;
}
export function activeAllocations(w:Workspace,inventory:Inventory,c?:CurrentCatalog){
 return reserveProjects(w.plans.filter(p=>p.active).map(p=>({id:p.id,materials:demandFor(p.draft,c,w.settings.industryProfiles?.[p.draft.recipeKey??defaultRecipeKey])})),inventory,w.settings.stationId);
}
