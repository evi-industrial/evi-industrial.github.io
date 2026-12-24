import type { Snapshot } from './reservations.ts';
export type Asset = {item_id:number;location_id:number;location_type:string;location_flag:string;type_id:number;quantity:number;is_singleton:boolean;is_blueprint_copy?:boolean};
export type AssetPage = {page:number;pages:number;lastModified:string;expiresAt:number;assets:readonly Asset[]};
export type CharacterAssets = {characterId:string;pages:readonly AssetPage[]};
const validId=(n:number)=>Number.isSafeInteger(n)&&n>0;
const validStringId=(s:string)=>/^[1-9]\d*$/.test(s)&&validId(Number(s));
export type AssetResult = {snapshot:Snapshot;reason:string|null;oldestSourceAt:number|null;excluded:{nested:number;nonHangar:number;singletonOrBlueprint:number}};
// No network or tokens: validate complete ESI pages supplied by the transport adapter.
// Only loose personal hangar stacks; no corp assets, containers or blueprints are inferred.
export function buildAssetSnapshot(stationId:string,characterIds:readonly string[],responses:readonly CharacterAssets[],excludedBlueprintTypes:ReadonlySet<number>,now:number):AssetResult {
  const ids=[...new Set(characterIds)].sort();
  const scope='personal-loose-hangar:v1:'+ids.join(',')+':blueprints:'+([...excludedBlueprintTypes].sort((a,b)=>a-b).join(','));
  const excluded={nested:0,nonHangar:0,singletonOrBlueprint:0};
  const fail=(reason:string,status:'unknown'|'stale'='unknown'):AssetResult=>({snapshot:{stationId,scope,status,quantities:{},observedAt:now},reason,oldestSourceAt:null,excluded});
  if(!validStringId(stationId)||!ids.length||ids.some(id=>!validStringId(id))||!Number.isFinite(now))return fail('Invalid station or character selection');
  const all:Asset[]=[];let oldest=now;
  for(const id of ids){
    const matches=responses.filter(r=>r.characterId===id);
    if(matches.length!==1||!matches[0].pages.length)return fail('Missing or duplicate character response');
    const pages=matches[0].pages; const first=pages[0]; const modified=Date.parse(first.lastModified);
    if(!validId(first.pages)||pages.length!==first.pages||!Number.isFinite(modified)||modified>now)return fail('Incomplete asset pages');
    const seenPages=new Set<number>();
    for(const p of pages){
      if(!validId(p.page)||p.page>first.pages||seenPages.has(p.page)||p.pages!==first.pages||p.lastModified!==first.lastModified)return fail('Inconsistent asset pagination');
      if(!Number.isFinite(p.expiresAt)||p.expiresAt<=now||p.expiresAt<=modified)return fail('Asset cache expired','stale');
      seenPages.add(p.page);all.push(...p.assets);
    }
    oldest=Math.min(oldest,modified);
  }
  const itemIds=new Set<number>();
  for(const asset of all){
    if(!validId(asset.item_id)||!validId(asset.location_id)||!validId(asset.type_id)||!validId(asset.quantity)||typeof asset.is_singleton!=='boolean'||typeof asset.location_flag!=='string'||typeof asset.location_type!=='string'||itemIds.has(asset.item_id))return fail('Invalid or duplicate asset');
    itemIds.add(asset.item_id);
  }
  const quantities:Record<number,number>={};
  for(const asset of all){
    if(itemIds.has(asset.location_id)){excluded.nested++;continue;}
    if(String(asset.location_id)!==stationId||asset.location_flag!=='Hangar'||!['station','other','item'].includes(asset.location_type)){excluded.nonHangar++;continue;}
    if(asset.is_singleton||asset.is_blueprint_copy===true||excludedBlueprintTypes.has(asset.type_id)){excluded.singletonOrBlueprint++;continue;}
    const q=(quantities[asset.type_id]??0)+asset.quantity;
    if(!Number.isSafeInteger(q))return fail('Asset quantity exceeds safe range');
    quantities[asset.type_id]=q;
  }
  return {snapshot:{status:'confirmed',stationId,scope,quantities,observedAt:now},reason:null,oldestSourceAt:oldest,excluded};
}
