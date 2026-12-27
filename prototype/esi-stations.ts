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
export async function loadStations(api:EsiAssets,ids:readonly string[],blueprints:ReadonlySet<number>,signal?:AbortSignal,clock=Date.now){
 const characters=[...new Set(ids)].sort(),responses=await mapConcurrent(characters,4,id=>api.character(id,signal));
 if(signal?.aborted)throw Error('Cancelled station discovery');
 return discoverStations(characters,responses,blueprints,clock());
}
