import type {CurrentCatalog} from '../current-catalog.ts';
import type {Reference} from '../market.ts';
import {reactionIndex,reactionTier} from './route-planner.ts';
export const materialGroups=['minerals','components','reaction-basic','reaction-advanced','moon','pi','ice','invention','other'] as const;
export type MaterialGroup=typeof materialGroups[number];
export type TableReferences=Record<string,Reference>;
const iceIds=new Set([16272,16273,16275,16274,17888,17887,17889]);
const indices=new WeakMap<CurrentCatalog,{products:Set<number>;reactions:ReturnType<typeof reactionIndex>}>();
function index(c:CurrentCatalog){let v=indices.get(c);if(!v){v={products:new Set([...c.recipes.values()].map(r=>r.id)),reactions:reactionIndex(c)};indices.set(c,v);}return v;}
export function materialGroup(c:CurrentCatalog|undefined,id:number):MaterialGroup{
 if((id>=34&&id<=40)||id===11399)return 'minerals';
 if(c?.acquisition?.pi.has(id))return 'pi';
 if(iceIds.has(id))return 'ice';
 if(!c)return 'other';
 const v=index(c);
 if(v.reactions.has(id))return reactionTier(v.reactions,id)==='advanced'?'reaction-advanced':'reaction-basic';
 return c.groups?.get(id)==='Moon Materials'?'moon':c.groups?.get(id)==='Datacores'?'invention':v.products.has(id)?'components':'other';
}
export function blueprintGroup(c:CurrentCatalog|undefined,activity:string,productId:number){return activity==='reaction'?(c?reactionTier(index(c).reactions,productId):'basic'):'manufacturing';}
export function tableSide(refs:TableReferences|undefined,key:string,fallback:Reference):Reference{return refs?.[key]??fallback;}
export function materialSide(refs:TableReferences|undefined,id:number,fallback:Reference):Reference{return refs?.['material:'+id]??fallback;}
export function validateTableReferences(raw:unknown):TableReferences|undefined{
 if(raw===undefined)return undefined;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid table references');
 const entries=Object.entries(raw);
 if(entries.length>10000)throw Error('Too many table references');
 const out:TableReferences={};
 for(const [key,side] of entries){if(![...materialGroups.map(g=>'materials:'+g),'blueprints:manufacturing','blueprints:advanced','blueprints:basic','pi:purchases'].includes(key)&&!/^((reaction|invention|material):[1-9][0-9]*)$/.test(key))throw Error('Invalid table reference key');if(!['jita-buy','jita-sell','jita-split','fiko-split'].includes(side as string))throw Error('Invalid table reference side');out[key]=side as Reference;}
 return out;
}
