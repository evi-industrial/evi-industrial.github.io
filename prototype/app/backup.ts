import {initialDraft} from './model.ts';
import {defaults,freshWorkspace,readWorkspace,workspaceKey} from './workspace.ts';
import type {Workspace} from './workspace.ts';
import type {CurrentCatalog} from '../current-catalog.ts';
const keys=['language','channel','stationId','inventoryConfirmed','prices','marketMode','livePrices','buyReference','sellReference','industryProfiles','activityProfiles','reactionStation','reprocessingStation','reprocessingTax','piProfiles','piSchedule','piOptions','iceYieldPpm','iceRich','iceRare','finance','manualStations','esiSelection','guestStationId','productionPilot','productionStation','piCommitted'] as const;
function clean(w:Workspace,c?:CurrentCatalog):Workspace{
 const v=readWorkspace({getItem:k=>k===workspaceKey?JSON.stringify(w):null},c);
 const settings=Object.fromEntries(keys.filter(k=>v.settings[k]!==undefined).map(k=>[k,v.settings[k]])) as Workspace['settings'];
 return {version:1,settings,draft:v.draft,selectedId:v.selectedId,plans:v.plans.map(p=>({id:p.id,name:p.name,draft:p.draft,active:p.active,updatedAt:p.updatedAt,...(p.legacySourceId===undefined?{}:{legacySourceId:p.legacySourceId}),...(p.needsReview===undefined?{}:{needsReview:p.needsReview})})),...(v.history===undefined?{}:{history:v.history})};
}
export function exportBackup(w:Workspace,release:string,now:number,c?:CurrentCatalog){return JSON.stringify({format:'eim-workspace-backup',version:1,createdAt:now,release,workspace:clean(w,c)},null,2);}
export function inspectBackup(raw:string,c:CurrentCatalog){
 if(raw.length>10000000)throw Error('Backup too large');const b=JSON.parse(raw);
 if(!b||b.format!=='eim-workspace-backup'||b.version!==1||!Number.isSafeInteger(b.createdAt)||b.createdAt<0||typeof b.release!=='string'||!b.workspace)throw Error('Invalid backup');
 return {workspace:clean(b.workspace,c),release:b.release,createdAt:b.createdAt};
}
// Restore only in a new, empty workspace; do not silently overwrite real plans or purchase history.
// Paused imported projects are reviewed against present stock before activation.
export function canRestoreBackup(current:Workspace){return !current.plans.length&&current.selectedId===null&&!Object.keys(current.history??{}).length&&!Object.keys(current.settings.manualStations??{}).length&&((JSON.stringify(current.draft)===JSON.stringify(initialDraft)&&JSON.stringify(current.settings)===JSON.stringify(defaults().settings))||(current.draft.blank===true&&JSON.stringify(current.settings)===JSON.stringify(freshWorkspace().settings)));}
export function restoreBackup(current:Workspace,incoming:Workspace):Workspace{
 if(!canRestoreBackup(current))throw Error('Existing work must be preserved');
 // Restore records, but no historical inventory snapshot becomes a current stock confirmation.
 return {...incoming,settings:{...incoming.settings,esiSelection:undefined,stationId:'demo-empty',guestStationId:'demo-empty',manualStations:undefined,inventoryConfirmed:false,productionPilot:undefined,productionStation:undefined},plans:incoming.plans.map(p=>({...p,active:false,needsReview:true}))};
}
