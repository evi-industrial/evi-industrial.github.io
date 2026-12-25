import {parseISK} from '../interactions.ts';
import type {IndustrialRecipe} from '../catalog.ts';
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
export function blueprintPlan(recipe:IndustrialRecipe,runs:number,intent?:BlueprintIntent,reserved=0){
 if(!intent)return null;
 const b=validateBlueprint(intent,recipe);
 if(!Number.isSafeInteger(runs)||runs<1)throw Error('Invalid runs');
 const count=b.kind==='bpc'?Math.ceil(runs/b.copyRuns!):1;
 if(!Number.isSafeInteger(reserved)||reserved<0||reserved>count)throw Error('Invalid reservation');
 const remaining=count-reserved;
 const expense=b.source==='provided'||remaining===0?0n:b.unitPrice===undefined?null:BigInt(remaining)*parseISK(b.unitPrice);
 return {intent:b,count,remaining,reserved,expense,acquisition:b.source==='purchase'?'planned' as const:'declared' as const};
}
export function blueprintRunChunks(runs:number,limit:number,copyRuns?:number):number[]{
 if(!Number.isSafeInteger(runs)||runs<1||!Number.isSafeInteger(limit)||limit<1||(copyRuns!==undefined&&(!Number.isSafeInteger(copyRuns)||copyRuns<1)))throw Error('Invalid runs');
 const chunks:number[]=[];let left=runs;
 while(left>0){let onCopy=Math.min(left,copyRuns??left);while(onCopy>0){if(chunks.length>=100000)throw Error('Too many jobs');const n=Math.min(onCopy,limit);chunks.push(n);onCopy-=n;left-=n;}}
 return chunks;
}
