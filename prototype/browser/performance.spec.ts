
import {test,expect} from '@playwright/test';
test('cold price revisions render progressively; warm startup does not request quotes again',async({page})=>{
 const cors={'access-control-allow-origin':'*','access-control-expose-headers':'x-pages,last-modified,expires'};
 const price=123.45,seen:number[]=[];let release:()=>void=()=>{};const hold=new Promise<void>(r=>release=r);
 await page.route('https://images.evetech.net/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await page.route('https://esi.evetech.net/markets/**/orders/**',async r=>{const id=Number(new URL(r.request().url()).searchParams.get('type_id'));seen.push(id);
  if(id===16274)await hold;else await new Promise<void>(resolve=>setTimeout(resolve,240));
  await r.fulfill({headers:{...cors,'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+300000).toUTCString()},json:[{order_id:id,type_id:id,location_id:60003760,price,is_buy_order:true,volume_remain:100000}]});
 });
 await page.addInitScript(()=>{const key='eim.development.workspace.v1';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{},marketMode:'live'},draft:{runs:12500,me:10,te:20,manual:{}},selectedId:null,plans:[]}));
  const perf={longTasks:[] as number[]};(window as unknown as {eimPerf:typeof perf}).eimPerf=perf;try{new PerformanceObserver(list=>perf.longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});}catch{}
 });
 const metrics=()=>page.evaluate(()=>({ms:Math.round(performance.now()),longTasks:(window as unknown as {eimPerf:{longTasks:number[]}}).eimPerf.longTasks}));
 const value=(name:string)=>page.locator('.materials-pane tbody tr').filter({hasText:name}).getByRole('button',{name:'123.45',exact:true});
 try{await page.goto('/app.html',{waitUntil:'domcontentloaded'});await expect(page.locator('.output-units')).toContainText('500,000');await expect(value('Robotics')).toBeVisible({timeout:15000});await expect(value('Helium Isotopes')).toHaveCount(0);const first=await metrics();release();
  await expect(value('Helium Isotopes')).toBeVisible({timeout:15000});await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible({timeout:15000});const cold=await metrics(),requests=seen.length;await page.getByRole('button',{name:'Diseño',exact:true}).click();
  await page.reload({waitUntil:'domcontentloaded'});await expect(value('Helium Isotopes')).toBeVisible();await expect(value('Robotics')).toBeVisible();const warm=await metrics();expect(seen.length).toBe(requests);
  const editStart=performance.now();await page.getByLabel('Runs',{exact:true}).fill('12501');await expect(page.locator('.output-units')).toContainText('500,040');const edit=Math.round(performance.now()-editStart);
  const beforeNavigation=seen.length;const primaryNav=page.getByRole('navigation',{name:'Navegación',exact:true});for(let i=0;i<10;i++){await page.getByRole('button',{name:'Preguntas',exact:true}).click();await primaryNav.getByRole('button',{name:'Diseño',exact:true}).click();}await expect(value('Robotics')).toBeVisible();expect(seen.length).toBe(beforeNavigation);console.log('PERF 20 warm navigations and runs edit additional quote requests '+(seen.length-requests));expect(first.ms).toBeLessThan(cold.ms);expect(warm.ms).toBeLessThan(cold.ms);expect(warm.ms).toBeLessThan(2500);expect(edit).toBeLessThan(1000);
  console.log('PERF browser cold-first/full/warm/edit: '+JSON.stringify({first,cold,warm,edit,requests,warmRequests:seen.length-requests}));
 }finally{release();}
});
