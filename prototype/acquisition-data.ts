export type PIRecipe={id:number;seconds:number;output:{id:number;quantity:number};inputs:{id:number;quantity:number}[];tier:number};
export type IceType={id:number;materials:{id:number;quantity:number}[]};
export type AcquisitionData={pi:ReadonlyMap<number,PIRecipe>;ice:readonly IceType[]};
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid acquisition record');return v as Record<string,unknown>;};
function material(v:unknown,names:ReadonlyMap<number,string>){const x=obj(v);if(!positive(x.id)||!positive(x.quantity)||!names.has(x.id))throw Error('Invalid acquisition material');return {id:x.id,quantity:x.quantity};}
export function readAcquisition(raw:unknown,names:ReadonlyMap<number,string>):AcquisitionData{
 const c=obj(raw);if(!Array.isArray(c.planetary)||!Array.isArray(c.iceMaterials))throw Error('Missing acquisition data');
 const pi=new Map<number,PIRecipe>(),ids=new Set<number>();
 for(const v of c.planetary){const r=obj(v);if(!positive(r.id)||ids.has(r.id)||!positive(r.seconds)||!Array.isArray(r.inputs)||!r.inputs.length)throw Error('Invalid schematic');const output=material(r.output,names),inputs=r.inputs.map(i=>material(i,names));if(pi.has(output.id)||new Set(inputs.map(i=>i.id)).size!==inputs.length)throw Error('Duplicate schematic');ids.add(r.id);pi.set(output.id,{id:r.id,seconds:r.seconds,output,inputs,tier:0});}
 const visiting=new Set<number>();
 function tier(id:number):number{const r=pi.get(id);if(!r)return 0;if(r.tier)return r.tier;if(visiting.has(id))throw Error('Cyclic PI recipe');visiting.add(id);r.tier=1+Math.max(...r.inputs.map(i=>tier(i.id)));visiting.delete(id);if(r.tier>4)throw Error('Unknown PI tier');return r.tier;}
 for(const id of pi.keys())tier(id);
 const ice:IceType[]=[],seen=new Set<number>();
 for(const v of c.iceMaterials){const r=obj(v);if(!positive(r.id)||seen.has(r.id)||!names.has(r.id)||!Array.isArray(r.materials)||!r.materials.length)throw Error('Invalid ice recipe');const materials=r.materials.map(m=>material(m,names));if(new Set(materials.map(m=>m.id)).size!==materials.length)throw Error('Duplicate ice material');seen.add(r.id);ice.push({id:r.id,materials});}
 if(pi.size<68||ice.length!==12)throw Error('Incomplete acquisition data');
 return {pi,ice};
}
