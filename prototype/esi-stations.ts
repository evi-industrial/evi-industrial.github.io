import {mapConcurrent} from './concurrent.ts';
import {buildAssetSnapshot} from './esi-inventory.ts';
import type {CharacterAssets} from './esi-inventory.ts';
import type {EsiAssets} from './esi-transport.ts';
import type {Snapshot} from './reservations.ts';
export type StationCandidate={id:string;kind:'station'|'structure';characterIds:string[];name:string|null;systemId:number|null;typeId?:number};
export type StationBatch={characters:string[];responses:CharacterAssets[];expiresAt:number;stations:StationCandidate[]};
export function discoverStations(ids:readonly string[],responses:readonly CharacterAssets[],blueprints:ReadonlySet<number>,now:number):StationBatch{
 const characters=[...new Set(ids)].sort();
 // Validate all pages and identities before deriving locations, even if no actual station is selected.
 if(responses.length!==characters.length||responses.some(r=>!characters.includes(r.characterId)))throw Error('Unexpected character response');
 const validation=buildAssetSnapshot('1',characters,responses,blueprints,now);
 if(validation.snapshot.status!=='confirmed')throw Error('Incomplete station discovery');
 const all=responses.flatMap(r=>r.pages.flatMap(p=>p.assets)),nested=new Set(all.map(a=>a.item_id));
 const stations=new Map<string,StationCandidate>();
 for(const r of responses)for(const p of r.pages)for(const a of p.assets){
  if(!characters.includes(r.characterId)||nested.has(a.location_id)||a.location_flag!=='Hangar'||!['station','item','other'].includes(a.location_type))continue;
  const kind=a.location_type==='station'?'station':a.location_id>=1000000000000?'structure':null;
  if(kind===null)continue;const id=String(a.location_id),old=stations.get(id);
  if(old&&old.kind!==kind)throw Error('Conflicting location identity');
  if(old){if(!old.characterIds.includes(r.characterId))old.characterIds.push(r.characterId);}
  else stations.set(id,{id,kind,characterIds:[r.characterId],name:null,systemId:null});
 }
 return {characters,responses:[...responses],expiresAt:Math.min(...responses.flatMap(r=>r.pages.map(p=>p.expiresAt))),stations:[...stations.values()].sort((a,b)=>a.id.localeCompare(b.id))};
}
export function snapshotFor(batch:StationBatch,stationId:string,blueprints:ReadonlySet<number>,now:number):Snapshot{
 if(!batch.stations.some(s=>s.id===stationId)||batch.expiresAt<=now)return {stationId,scope:'unconfirmed',status:'unknown',quantities:{},observedAt:now};
 return buildAssetSnapshot(stationId,batch.characters,batch.responses,blueprints,now).snapshot;
}
// Rebuild only previously validated data at its actual observation time. Never upgrade stale stock.
export function retainedStationSnapshot(batch:StationBatch,stationId:string,blueprints:ReadonlySet<number>,observedAt:number,now:number):Snapshot{
 const current=snapshotFor(batch,stationId,blueprints,now);if(current.status==='confirmed'||batch.expiresAt>now)return current;
 if(!Number.isFinite(observedAt)||observedAt>now||observedAt>=batch.expiresAt)return current;
 const previous=snapshotFor(batch,stationId,blueprints,observedAt);
 return previous.status==='confirmed'?{...previous,status:'stale'}:current;
}
export async function loadStations(api:EsiAssets,ids:readonly string[],blueprints:ReadonlySet<number>,signal?:AbortSignal,clock=Date.now){
 const characters=[...new Set(ids)].sort(),responses=await mapConcurrent(characters,4,id=>api.character(id,signal));
 if(signal?.aborted)throw Error('Cancelled station discovery');
 return discoverStations(characters,responses,blueprints,clock());
}

// Industrial location discovery is separate from verified personal loose-hangar stock.
export function stationCandidate(id:string,characterIds:readonly string[]=[]):StationCandidate|null{
 const n=Number(id);if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(n))return null;
 const kind=n>=1000000000000?'structure':n>=60000000&&n<64000000?'station':null;
 return kind?{id,kind,characterIds:[...new Set(characterIds)],name:null,systemId:null}:null;
}
export function mergeStations(...lists:(readonly StationCandidate[])[]):StationCandidate[]{
 const out=new Map<string,StationCandidate>();
 for(const list of lists)for(const s of list){const previous=out.get(s.id);if(previous&&previous.kind!==s.kind)continue;
  out.set(s.id,{...(previous??s),...(s.name&&s.systemId!==null?{name:s.name,systemId:s.systemId,typeId:s.typeId}:{}),characterIds:[...new Set([...(previous?.characterIds??[]),...s.characterIds])]});
 }
 return [...out.values()].sort((a,b)=>(a.name??a.id).localeCompare(b.name??b.id));
}
