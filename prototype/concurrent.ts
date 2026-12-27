/** Bounded work, preserving input ordering. No unbounded request fan-out. */
export async function mapConcurrent<T,R>(items:readonly T[],limit:number,work:(item:T,index:number)=>Promise<R>):Promise<R[]>{
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid concurrency');
 const results:R[]=new Array(items.length);let cursor=0,failed=false;
 const worker=async()=>{while(!failed&&cursor<items.length){const i=cursor++;try{results[i]=await work(items[i],i);}catch(e){failed=true;throw e;}}};
 await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));return results;
}
