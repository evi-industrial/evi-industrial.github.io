import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
test('capture desktop and mobile review evidence',async({page})=>{
 const dir='visual-review';mkdirSync(dir,{recursive:true});
 const stats:{page:string;width:number;loadedIcons:number;totalIcons:number}[]=[];
 await page.goto('/app.html');
 await expect(page.locator('.production h2')).toHaveText('Helium Fuel Block');
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?960:844});
  for(const [name,key] of [['Diseño','design'],['Planes','plans'],['Dashboard','dashboard'],['Ajustes','settings']]){
   await page.getByRole('button',{name,exact:true}).click();
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.evaluate(async()=>{await Promise.race([Promise.allSettled([...document.images].map(i=>i.decode())),new Promise(r=>setTimeout(r,2500))]);});
   const icons=await page.evaluate(()=>({loadedIcons:[...document.images].filter(i=>i.complete&&i.naturalWidth>0).length,totalIcons:document.images.length}));
   stats.push({page:key,width,...icons});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   await page.screenshot({path:dir+'/'+key+'-'+width+'.png',fullPage:true,animations:'disabled',timeout:15000});
  }
 }
 writeFileSync(dir+'/icon-status.json',JSON.stringify(stats,null,2));
});
