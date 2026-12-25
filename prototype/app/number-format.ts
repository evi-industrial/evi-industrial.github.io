// Presentation only. Canonical values and clipboard data never contain grouping commas.
export function formatNumber(raw:string|number|bigint,minFraction=0):string{
 const s=String(raw),m=/^([+-]?)(\d+)(?:\.(\d*))?$/.exec(s);
 if(!m)return s;
 const fraction=m[3];
 return m[1]+m[2].replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction!==undefined||minFraction>0?'.': '')+(fraction??'').padEnd(minFraction,'0');
}
export function formatDisplay(s:string):string{
 const m=/^([+-]?\d+(?:\.\d+)?)( ?(?:[MB] ISK|ISK|%))?$/.exec(s);
 return m?formatNumber(m[1],m[2]&&!/[MB] ISK/.test(m[2])?2:0)+(m[2]??''):s;
}
export function editNumber(text:string,decimals:number):string|null{
 const raw=text.replace(/,/g,'');
 if(raw==='')return '';
 return (decimals===0?/^\d+$/:new RegExp('^\\d*(?:\\.\\d{0,'+decimals+'})?$')).test(raw)?raw:null;
}
export function caretAfterGrouping(display:string,significant:number):number{
 if(significant<=0)return 0;
 let count=0;
 for(let i=0;i<display.length;i++)if(display[i]!==','&&++count===significant)return i+1;
 return display.length;
}

// Compact financial summaries, never for exact table values or saved amounts.
export function compactISK(cents:bigint):string|null{
 const n=cents<0n?-cents:cents;
 const million=100000000n,billion=100000000000n;
 if(n<million)return null;
 let unit=n>=billion?billion:million;
 let hundredths=(n*100n+unit/2n)/unit;
 if(unit===million&&hundredths>=100000n){unit=billion;hundredths=(n*100n+unit/2n)/unit;}
 const fraction=String(hundredths%100n).padStart(2,'0').replace(/0+$/,'');
 return (cents<0n?'-':'')+formatNumber(hundredths/100n)+(fraction?'.'+fraction:'')+(unit===billion?'B ISK':'M ISK');
}
