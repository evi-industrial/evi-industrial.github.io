/** Honor modern HTTP freshness first, legacy Expires only when no explicit max-age exists. */
export function cacheExpiry(headers:Headers,now:number):number{
 const control=headers.get('cache-control')??'';
 if(/(?:^|,)\s*no-(?:cache|store)\b/i.test(control))return now;
 const max=control.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?(?:\s*,|\s*$)/i);
 if(max){const ttl=Number(max[1])*1000,age=Number(headers.get('age')??'0')*1000,date=Date.parse(headers.get('date')??'');if(!Number.isFinite(ttl))return NaN;const elapsed=Math.max(0,Number.isFinite(age)?age:0,Number.isFinite(date)?now-date:0);return now+Math.max(0,ttl-elapsed);}
 return Date.parse(headers.get('expires')??'');
}
export type PublicStorage=Pick<Storage,'getItem'|'setItem'>;
export function browserStorage():PublicStorage|undefined{try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}
export async function originLock<T>(name:string,enabled:boolean,work:()=>Promise<T>):Promise<T>{
 if(enabled&&typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request(name,work);
 return work();
}
