import {parseISK} from '../interactions.ts';
import type {IndustrialRecipe} from '../catalog.ts';
import type {Profile} from './industry-profile.ts';
import {emptyProfile} from './industry-profile.ts';
export type BlueprintIntent={kind:'bpo'|'bpc'|'formula';source:'purchase'|'provided';copyRuns?:number;unitPrice?:string};
export function validateBlueprint(value:unknown,recipe:IndustrialRecipe):BlueprintIntent{
 if(!value||typeof value!=='object')throw Error('Invalid blueprint intent');
 const b=value as BlueprintIntent;
 if(!['bpo','bpc','formula'].includes(b.kind)||!['purchase','provided'].includes(b.source)||(recipe.activity==='reaction')!==(b.kind==='formula'))throw Error('Wrong blueprint activity');
 // Provided copies are intentionally not supported until shared physical BPC reservations exist.
 if(b.kind==='bpc'&&(b.source!=='purchase'||!Number.isSafeInteger(b.copyRuns)||b.copyRuns!<1||b.copyRuns!>100000))throw Error('Invalid copy capacity');
 if(b.unitPrice!==undefined){if(typeof b.unitPrice!=='string')throw Error('Invalid price');parseISK(b.unitPrice);}
 return {kind:b.kind,source:b.source,...(b.kind==='bpc'?{copyRuns:b.copyRuns}:{}),...(b.source==='purchase'&&b.unitPrice!==undefined?{unitPrice:b.unitPrice}:{})};
}
export function blueprintPlan(recipe:IndustrialRecipe,runs:number,intent?:BlueprintIntent){
 if(!intent)return null;
 const b=validateBlueprint(intent,recipe);
 if(!Number.isSafeInteger(runs)||runs<1)throw Error('Invalid runs');
 const count=b.kind==='bpc'?Math.ceil(runs/b.copyRuns!):1;
 const expense=b.source==='provided'?0n:b.unitPrice===undefined?null:BigInt(count)*parseISK(b.unitPrice);
 return {intent:b,count,expense,acquisition:b.source==='purchase'?'planned' as const:'declared' as const};
}
export function effectiveProfile(recipe:IndustrialRecipe,intent:BlueprintIntent|undefined,profile?:Profile):Profile|undefined{
 if(!intent||intent.kind!=='bpc')return profile;
 const b=validateBlueprint(intent,recipe);
 // Preserve the physical copy boundaries even if facility run cap is smaller.
 return {...(profile??emptyProfile),maxRuns:profile?.maxRuns||b.copyRuns!};
}
export function blueprintRunChunks(runs:number,limit:number,copyRuns?:number):number[]{
 if(!Number.isSafeInteger(runs)||runs<1||!Number.isSafeInteger(limit)||limit<1||(copyRuns!==undefined&&(!Number.isSafeInteger(copyRuns)||copyRuns<1)))throw Error('Invalid runs');
 const chunks:number[]=[];let left=runs;
 while(left>0){let onCopy=Math.min(left,copyRuns??left);while(onCopy>0){const n=Math.min(onCopy,limit);chunks.push(n);onCopy-=n;left-=n;}}
 return chunks;
}
