export const ICE_YIELD_MAX=90.6;
export const ICE_YIELD_MIN=0.1;
export function normalizeIceYieldPpm(ppm:number):number{
 if(!Number.isSafeInteger(ppm)||ppm<1||ppm>1000000)throw Error('Invalid ice yield');
 return Math.max(1000,Math.min(906000,Math.round(ppm/1000)*1000));
}
export function parseIceYield(text:string):number|undefined{
 if(text==='')return undefined;
 if(!/^\d+(?:\.\d{0,1})?$/.test(text))throw Error('Invalid ice yield');
 const n=Number(text);
 if(!Number.isFinite(n)||n<ICE_YIELD_MIN||n>ICE_YIELD_MAX)throw Error('Invalid ice yield');
 return Math.round(n*10000);
}
