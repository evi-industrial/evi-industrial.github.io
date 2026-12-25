import type {IceType} from './acquisition-data.ts';
import type {Requirement} from './engine.ts';
export const iceProducts=[16272,16273,16275,16274,17888,17887,17889] as const;
const products=new Set<number>(iceProducts);
const groups=[[16262,17978,16274],[16265,17976,17888],[16264,17975,17887],[16263,17977,17889]] as const;
const byproducts=[16272,16273,16275];
const int=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const safe=(n:number)=>{if(!int(n))throw Error('Unsafe ice quantity');return n;};
export function iceDemand(rows:readonly Requirement[]){
 const m=new Map<number,number>();for(const r of rows){if(!products.has(r.id))continue;if(r.remaining===null)return null;if(!int(r.remaining))throw Error('Invalid ice demand');if(r.remaining)m.set(r.id,safe((m.get(r.id)??0)+r.remaining));}return m;
}
function combinations<T>(items:readonly T[],n:number):T[][]{if(n===0)return [[]];const out:T[][]=[];for(let i=0;i<=items.length-n;i++)for(const tail of combinations(items.slice(i+1),n-1))out.push([items[i],...tail]);return out;}
// Only used to generate feasible integer candidates; every yield and coverage check below uses exact arithmetic.
function solve(matrix:number[][],rhs:number[]):number[]|null{
 const n=rhs.length,a=matrix.map((r,i)=>[...r,rhs[i]]);
 for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;if(Math.abs(a[p][i])<1e-9)return null;[a[i],a[p]]=[a[p],a[i]];const d=a[i][i];for(let k=i;k<=n;k++)a[i][k]/=d;for(let j=0;j<n;j++)if(j!==i){const f=a[j][i];for(let k=i;k<=n;k++)a[j][k]-=f*a[i][k];}}
 const x=a.map(r=>r[n]);return x.some(v=>!Number.isFinite(v)||v<-1e-6)?null:x.map(v=>Math.max(0,v));
}
export function planIce(need:ReadonlyMap<number,number>,types:readonly IceType[],yieldPpm:number,rich:boolean,allowKrystallos:boolean){
 if(!Number.isSafeInteger(yieldPpm)||yieldPpm<1||yieldPpm>1000000)throw Error('Invalid reprocessing efficiency');
 for(const [id,q] of need)if(!products.has(id)||!int(q))throw Error('Invalid ice requirement');
 const selected=[...groups.map(g=>rich?g[1]:g[0]),16266,16267,16268,...(allowKrystallos?[16269]:[])];
 const table=new Map(types.map(t=>[t.id,t]));
 if(selected.some(id=>!table.has(id)))throw Error('Missing ice types');
 const y=(id:number,product:number)=>table.get(id)!.materials.find(m=>m.id===product)?.quantity??0;
 const output=(id:number,q:number,product:number)=>safe(Number(BigInt(q)*BigInt(y(id,product))*BigInt(yieldPpm)/1000000n));
 const units=(id:number,product:number,q:number)=>{const d=BigInt(y(id,product))*BigInt(yieldPpm);if(d<=0n)throw Error('No ice output');return safe(Number((BigInt(q)*1000000n+d-1n)/d));};
 type Mix=Map<number,number>;
 const fixed:Mix=new Map();
 for(const g of groups){const q=need.get(g[2])??0;if(q)fixed.set(rich?g[1]:g[0],units(rich?g[1]:g[0],g[2],q));}
 const made=(mix:Mix,p:number)=>safe([...mix].reduce((n,[id,q])=>n+output(id,q,p),0));
 const deficit=(mix:Mix,p:number)=>Math.max(0,(need.get(p)??0)-made(mix,p));
 const total=(mix:Mix)=>safe([...mix.values()].reduce((n,q)=>n+q,0));
 const pool=selected.filter(i=>[16266,16267,16268,16269].includes(i));
 const covered=(mix:Mix)=>iceProducts.every(p=>deficit(mix,p)===0);
 let best:Mix|null=null;
 function consider(candidate:Mix){
  const mix=new Map(candidate);
  // Close small rounding deficits exactly, or large deficits left by an incomplete candidate.
  for(const p of byproducts){const q=deficit(mix,p);if(q){const choices=[...pool].filter(id=>y(id,p)>0).sort((a,b)=>y(b,p)-y(a,p)||a-b);if(!choices.length)return;const id=choices[0];mix.set(id,safe((mix.get(id)??0)+units(id,p,q)));}}
  if(!covered(mix))return;
  // Remove redundant blocks using binary search, never touching mandatory isotope minimums.
  for(const id of pool){let lo=0,hi=mix.get(id)??0;while(lo<hi){const mid=Math.floor((lo+hi)/2);mix.set(id,mid);if(covered(mix))hi=mid;else lo=mid+1;}mix.set(id,lo);}
  if(covered(mix)&&(!best||total(mix)<total(best)))best=new Map(mix);
 }
 consider(fixed);
 // Continuous vertices for the remaining three resources, rounded upward and repaired.
 for(let n=1;n<=3;n++)for(const ids of combinations(pool,n))for(const rows of combinations(byproducts,n)){
  const solution=solve(rows.map(p=>ids.map(id=>y(id,p)*yieldPpm/1000000)),rows.map(p=>deficit(fixed,p)));
  if(solution){const mix=new Map(fixed);ids.forEach((id,i)=>mix.set(id,safe(Math.ceil(solution[i]))));consider(mix);}
 }
 if(best===null)throw Error('No feasible ice mix');
 const chosen:Mix=best;
 const blocks=[...chosen].filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity}));
 const coverage=iceProducts.filter(id=>(need.get(id)??0)>0||made(chosen,id)>0).map(id=>({id,required:need.get(id)??0,output:made(chosen,id)}));
 const lower=total(fixed)+Math.max(0,...byproducts.map(p=>{const q=deficit(fixed,p),max=Math.max(...selected.map(id=>y(id,p)));return q?safe(Number((BigInt(q)*1000000n+BigInt(max)*BigInt(yieldPpm)-1n)/(BigInt(max)*BigInt(yieldPpm)))):0;}));
 return {blocks,coverage,total:total(chosen),lowerBound:lower,provenMinimum:total(chosen)===lower};
}
