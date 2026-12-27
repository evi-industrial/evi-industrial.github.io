import {test,expect} from '@playwright/test';
const demoWorkspace={version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{16274:'120.00'}},draft:{runs:200,me:10,te:20,manual:{}},selectedId:null,plans:[]};
async function seedDemo(page:import('@playwright/test').Page){await page.addInitScript(w=>{if(!localStorage.getItem('eim.development.workspace.v1')&&!localStorage.getItem('eim.development.slice.v1'))localStorage.setItem('eim.development.workspace.v1',JSON.stringify(w));},demoWorkspace);}

import {mkdirSync,writeFileSync} from 'node:fs';
test('capture desktop and mobile review evidence',async({page})=>{
 const dir='visual-review';mkdirSync(dir,{recursive:true});
 const stats:{page:string;width:number;loadedIcons:number;totalIcons:number}[]=[];
 await seedDemo(page);await page.goto('/app.html');
 await expect(page.locator('.production h2')).toHaveText('Helium Fuel Block');
 await page.evaluate(()=>document.fonts.ready);
 expect(await page.evaluate(()=>document.fonts.check('700 32px "Barlow Semi Condensed"')&&[...document.fonts].some(f=>f.family.includes('Barlow Semi Condensed')&&f.status==='loaded'))).toBe(true);
 await expect(page.locator('.production .output')).toContainText('1D 16H 0M');
 for(const width of [1440,1024,390]){
  await page.setViewportSize({width,height:width===390?844:960});
  for(const [name,key] of [['Diseño','design'],['Planes','plans'],['Panel','dashboard'],['Ajustes','settings']]){
   await page.getByRole('button',{name,exact:true}).click();
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.evaluate(async()=>{await Promise.race([Promise.allSettled([...document.images].map(i=>i.decode())),new Promise(r=>setTimeout(r,2500))]);});
   const italics=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).fontStyle!=='normal'&&e.textContent?.trim()).map(e=>e.tagName+': '+e.textContent?.slice(0,80)));expect(italics).toEqual([]);
   const icons=await page.evaluate(()=>({loadedIcons:[...document.images].filter(i=>i.complete&&i.naturalWidth>0).length,totalIcons:document.images.length}));
   stats.push({page:key,width,...icons});
   const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!e.closest('.table-wrap');}).slice(0,10).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))}));expect(geometry.width,JSON.stringify({key,viewportWidth:width,...geometry})).toBeLessThanOrEqual(width+1);
   if(key==='design'){
    const layout=await page.evaluate(()=>{const a=document.querySelector('.design-workspace .hero')!.getBoundingClientRect(),b=document.querySelector('.production')!.getBoundingClientRect(),c=document.querySelector('.plan-actions')!.getBoundingClientRect(),d=document.querySelector('.materials-pane .requirement-main')!.getBoundingClientRect(),e=document.querySelector('.materials-pane .requirement-summary')!.getBoundingClientRect();return {profit:a.top,product:b.top,actions:c.top,summary:e.top,table:d.top,ratio:d.width/e.width,tabShadow:getComputedStyle(document.querySelector('.requirement-tabs button[aria-pressed=true]')!).boxShadow};});
    const navGeometry=await page.evaluate(()=>{const top=document.querySelector('.workspace-nav')!,bottom=document.querySelector('.requirement-tabs')!,fields=document.querySelector('.production-fields')!,product=fields.querySelector('.product-picker')!.getBoundingClientRect(),inputs=fields.querySelector('.inputs')!.getBoundingClientRect(),search=fields.querySelector('.search-field')!.getBoundingClientRect(),runs=fields.querySelector('.inputs input')!.getBoundingClientRect(),te=fields.querySelector('[aria-label="TE"]')!.getBoundingClientRect(),rail=fields.querySelector('.production-global-actions')!.getBoundingClientRect();return {gapTop:getComputedStyle(top).gap,gapBottom:getComputedStyle(bottom).gap,gapFields:getComputedStyle(fields).gap,gapInputs:getComputedStyle(fields.querySelector('.inputs')!).gap,gapActions:getComputedStyle(fields.querySelector('.production-global-actions')!).gap,gapBottomActions:getComputedStyle(bottom.querySelector('.shared-nav-actions')!).gap,railTop:rail.right,railBottom:bottom.querySelector('.shared-nav-actions')!.getBoundingClientRect().right,productWidth:product.width,inputsWidth:inputs.width,fieldTop:search.top,runsTop:runs.top,teRight:te.right,railLeft:rail.left,railY:rail.top,teY:te.top};});for(const gap of [navGeometry.gapTop,navGeometry.gapBottom,navGeometry.gapFields,navGeometry.gapInputs,navGeometry.gapActions,navGeometry.gapBottomActions])expect(gap).toBe('6px');expect(navGeometry.railLeft).toBeGreaterThanOrEqual(navGeometry.teRight-1);expect(Math.abs(navGeometry.railY-navGeometry.teY)).toBeLessThanOrEqual(1);if(width>=1024){expect(Math.abs(navGeometry.productWidth-navGeometry.inputsWidth)).toBeLessThanOrEqual(1);expect(Math.abs(navGeometry.railTop-navGeometry.railBottom)).toBeLessThanOrEqual(1);expect(Math.abs(navGeometry.fieldTop-navGeometry.runsTop)).toBeLessThanOrEqual(1);}await expect(page.locator('.production-fields .shared-nav-actions button')).toHaveCount(2);await expect(page.locator('.workspace-nav .shared-nav-actions,.profit-refresh,.product-reset,.new-plan-control')).toHaveCount(0);
    expect(layout.profit).toBeLessThan(layout.product);expect(layout.actions).toBeGreaterThan(layout.table);expect(layout.tabShadow).toBe('none');
    if(width===1440){expect(layout.ratio).toBeGreaterThan(1.8);expect(layout.ratio).toBeLessThan(2.2);expect(Math.abs(layout.summary-layout.table)).toBeLessThan(2);}
    const headerStyles=await page.evaluate(()=>{const table=document.querySelector('.materials-pane .material-block-head')!,summary=document.querySelector('.materials-pane .summary-card-head')!,missing=document.querySelector('.materials-pane .summary-heading')!,button=missing.querySelector('.summary-copy')!;const b=button.getBoundingClientRect(),m=missing.getBoundingClientRect();return {table:getComputedStyle(table).backgroundColor,summary:getComputedStyle(summary).backgroundColor,missing:getComputedStyle(missing).backgroundColor,headerHeight:Math.abs(table.getBoundingClientRect().height-summary.getBoundingClientRect().height),headerTextY:Math.abs(table.querySelector('h3')!.getBoundingClientRect().top-summary.querySelector('h3')!.getBoundingClientRect().top),fits:b.left>=m.left&&b.right<=m.right&&b.top>=m.top&&b.bottom<=m.bottom};});
    expect(headerStyles.summary).toBe(headerStyles.table);expect(headerStyles.missing).toBe(headerStyles.table);expect(headerStyles.fits).toBe(true);expect(headerStyles.headerHeight).toBeLessThanOrEqual(1);if(width===1440)expect(headerStyles.headerTextY).toBeLessThanOrEqual(1);
    const tables=await page.locator('.materials-pane .material-block').evaluateAll(blocks=>blocks.map(block=>{
     const r=block.getBoundingClientRect();const table=block.querySelector('table')!;const tr=table.querySelector('tbody tr')!;const cells=[...tr.querySelectorAll('td')].map(td=>{const c=td.getBoundingClientRect();return {left:c.left,right:c.right,width:c.width,text:td.textContent};});
     return {left:r.left,right:r.right,clientWidth:block.clientWidth,scrollWidth:block.scrollWidth,cells};
    }));
    expect(tables.length).toBeGreaterThan(0);
    for(const g of tables){expect(g.cells).toHaveLength(6);expect(g.cells.every((c,i)=>c.width>0&&(i>=4||c.text?.trim()))).toBeTruthy();if(width===1440){expect(g.scrollWidth,JSON.stringify(g)).toBeLessThanOrEqual(g.clientWidth+2);expect(g.cells[5].right,JSON.stringify(g)).toBeLessThanOrEqual(g.right+1);}}
   }
   await page.screenshot({path:dir+'/'+key+'-'+width+'.png',fullPage:true,animations:'disabled',timeout:15000});
   if(key==='settings'){for(const [tab,file] of [['Inventario','stock'],['Finanzas','finance'],['Estaciones','production'],['Plan de Producción','planner'],['Planetaria y Hielo','pi-settings'],['Apariencia','appearance'],['Respaldo','backup']]){if(tab==='Finanzas'||tab==='Apariencia'||tab==='Respaldo'){await page.locator('.settings-nav').getByRole('button',{name:tab==='Finanzas'?'Inventario':'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:tab,exact:true}).click();}else await page.locator('.settings-nav').getByRole('button',{name:tab,exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth),file).toBeLessThanOrEqual(width+1);await page.screenshot({path:dir+'/'+file+'-'+width+'.png',fullPage:true,animations:'disabled',timeout:15000});}await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();}
   if(key==='design'){await expect(page.locator('.production img[data-item-icon="4247"]')).toBeVisible();await expect(page.locator('.production img[data-item-icon="4315"]')).toHaveCount(0);for(const [tab,file] of [['Planos y Fórmulas','blueprints'],['Industria Planetaria','pi'],['Hielo','ice']]){await page.getByRole('button',{name:tab,exact:true}).click();if(tab==='Planos y Fórmulas'){const labels=await page.locator('.blueprint-plan .table-actions button').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,width:n.clientWidth,content:n.scrollWidth})));for(const label of labels)expect(label.content,JSON.stringify(label)).toBeLessThanOrEqual(label.width+1);}if(tab==='Industria Planetaria'){await expect(page.locator('.pi-metrics progress')).toHaveCount(0);const piHeaders=await page.locator('.pi-pane').evaluate(el=>{const a=el.querySelector('.pi-metric-card .material-block-head')!,b=el.querySelector('.summary-card-head')!;return {a:getComputedStyle(a).backgroundColor,b:getComputedStyle(b).backgroundColor,height:Math.abs(a.getBoundingClientRect().height-b.getBoundingClientRect().height),top:Math.abs(a.getBoundingClientRect().top-b.getBoundingClientRect().top)};});expect(piHeaders.a).toBe(piHeaders.b);expect(piHeaders.height).toBeLessThanOrEqual(1);if(width===1440)expect(piHeaders.top).toBeLessThanOrEqual(1);const geometry=await page.locator('.pi-metrics').evaluate(el=>{const rows=[...el.querySelectorAll('.pi-metric-row')];return {background:getComputedStyle(el).backgroundColor,divider:getComputedStyle(rows[1]).borderTopWidth,rows:rows.map(row=>[...row.children].map(c=>{const r=c.getBoundingClientRect(),label=c.querySelector('span')!,value=c.querySelector('strong')!;return {width:r.width,top:r.top,leftBorder:getComputedStyle(c).borderLeftWidth,rightBorder:getComputedStyle(c).borderRightWidth,gap:value.getBoundingClientRect().top-label.getBoundingClientRect().bottom};}))};});expect(geometry.background).toBe('rgb(13, 13, 13)');expect(geometry.divider).toBe('1px');expect(geometry.rows).toHaveLength(2);for(const row of geometry.rows){expect(row).toHaveLength(3);expect(Math.max(...row.map(c=>c.width))-Math.min(...row.map(c=>c.width))).toBeLessThan(2);expect(Math.max(...row.map(c=>c.top))-Math.min(...row.map(c=>c.top))).toBeLessThan(2);for(const pair of row){expect(pair.leftBorder).toBe('0px');expect(pair.rightBorder).toBe('0px');expect(pair.gap).toBeGreaterThanOrEqual(-1);expect(pair.gap).toBeLessThanOrEqual(7);}}}const panels=await page.locator('.requirements-pane:not([hidden])').evaluate(el=>({main:el.querySelector('.requirement-main')!.getBoundingClientRect().width,summary:el.querySelector('.requirement-summary,.ice-summary')!.getBoundingClientRect().width}));if(width===1440){if(tab==='Hielo')expect(Math.abs(panels.main-panels.summary)).toBeLessThanOrEqual(1);else expect(panels.main/panels.summary).toBeGreaterThan(1.8);}await page.screenshot({path:dir+'/'+file+'-'+width+'.png',fullPage:true,animations:'disabled',timeout:15000});}await page.getByRole('button',{name:'Materiales',exact:true}).click();}
  }
 }
 writeFileSync(dir+'/icon-status.json',JSON.stringify(stats,null,2));
});

test('capture optimized PI with configured demonstration characters and prices',async({page})=>{
 const dir='visual-review';mkdirSync(dir,{recursive:true});
 await page.addInitScript(()=>{
  if(!localStorage.getItem('eim.development.workspace.v1'))localStorage.setItem('eim.development.workspace.v1',JSON.stringify({version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{16274:'120',3683:'1200',9848:'80000',44:'15000',3689:'10000',9832:'9000'},piProfiles:Array.from({length:4},(_,i)=>({id:'fixture-'+i,name:'Personaje '+(i+1),maxPlanets:6,committed:0})),piOptions:{deadlineHours:120,logistics:'1000000'},piSchedule:{extractHours:120,p2Hours:120,p3Hours:120,rawPerHour:48000,basicFactories:8,p2Factories:12,p3Factories:25}},draft:{runs:2000,me:10,te:20,manual:{}},selectedId:null,plans:[]}));
 });
 await page.goto('/app.html');await page.setViewportSize({width:1440,height:960});
 await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();
 await page.getByRole('button',{name:'Optimizar Producción',exact:true}).click();
 await expect(page.locator('.pi-metrics .pi-savings')).not.toHaveText('—');
 await expect(page.locator('.pi-plan-details')).toContainText('Plan por Personaje');
 await expect(page.locator('.pi-plan-details')).toContainText('Oxygen');
 const purchaseHeader=await page.locator('.pi-purchases').evaluate(el=>{const h=el.querySelector('.material-block-head')!,th=el.querySelector('th')!,td=el.querySelector('tbody td')!;return {category:getComputedStyle(h).backgroundColor,column:getComputedStyle(th).backgroundColor,body:getComputedStyle(td).backgroundColor,height:h.getBoundingClientRect().height};});expect(purchaseHeader.category).toBe('rgb(36, 36, 36)');expect(purchaseHeader.column).toBe('rgb(13, 13, 13)');expect(purchaseHeader.body).toBe(purchaseHeader.column);expect(purchaseHeader.height).toBe(48);
 const actions=await page.locator('.pi-action-group button').evaluateAll(bs=>bs.map(b=>({x:b.getBoundingClientRect().x,y:b.getBoundingClientRect().y})));expect(actions.length).toBeGreaterThanOrEqual(4);expect(Math.max(...actions.map(b=>b.y))-Math.min(...actions.map(b=>b.y))).toBeLessThanOrEqual(1);expect(actions[0].x).toBeLessThan(actions[1].x);
 await expect(page.locator('.pi-production-list thead th')).toHaveText(['Material','Planetas','Rendimiento']);await expect(page.locator('.pi-editorial-intro,.pi-chain-details,.pi-donut')).toHaveCount(0);const layout=await page.locator('.pi-plan-details').evaluate(el=>{const p=el.querySelector('.pi-production-list')!.getBoundingClientRect(),b=el.querySelector('.pi-purchases')!.getBoundingClientRect(),c=el.querySelector('.pi-character-plan')!.getBoundingClientRect();return {top:p.top,buyTop:b.top,produceRight:p.right,buyLeft:b.left,charactersTop:c.top,bottom:Math.max(p.bottom,b.bottom)};});expect(Math.abs(layout.top-layout.buyTop)).toBeLessThanOrEqual(1);expect(layout.produceRight).toBeLessThanOrEqual(layout.buyLeft);expect(layout.charactersTop).toBeGreaterThanOrEqual(layout.bottom);
 const supportStyles=await page.locator('.clocks,.output-label,.profit-kpis h3,.pi-metric>span,.pi-cost-breakdown span,.pi-pane .requirement-summary>p').evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>{const s=getComputedStyle(e);return [s.fontSize,s.fontWeight,s.fontStyle,s.lineHeight].join('|');}));expect(new Set(supportStyles).size).toBe(1);
 await expect(page.locator('.pi-metrics .pi-metric-row').nth(1).locator('.pi-metric strong').first()).not.toHaveText('—');
 const expected=await page.locator('.pi-metrics .pi-metric-row').nth(1).locator('.pi-metric strong').first().innerText();
 await page.getByRole('button',{name:'Aplicar Previsión',exact:true}).click();
 await expect(page.locator('.pi-forecast-context strong').first()).toHaveText(expected);
 await expect(page.locator('.pi-forecast-context')).toContainText('Previsión aplicada');
 await page.getByRole('button',{name:'Panel',exact:true}).click();await expect(page.locator('.self-source-forecast .forecast-metrics strong').nth(1)).toHaveText(expected);await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('button',{name:'Recalcular Todo',exact:true}).click();await page.getByRole('button',{name:'Panel',exact:true}).click();await expect(page.locator('.self-source-forecast .forecast-metrics strong').nth(1)).toHaveText(expected);await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(page.locator('.pi-forecast-context')).toContainText('Previsión aplicada');
 await expect(page.locator('.pi-forecast-strip')).toHaveCount(0);
 const detailsWidth=await page.locator('.pi-plan-details').evaluate(el=>({details:el.getBoundingClientRect().width,parent:el.parentElement!.clientWidth,main:el.parentElement!.querySelector('.requirement-main')!.getBoundingClientRect().width}));expect(detailsWidth.details).toBeGreaterThan(detailsWidth.main*1.3);
 await page.getByRole('button',{name:'Materiales',exact:true}).click();
 await expect(page.locator('.pi-forecast-context')).not.toBeVisible();
 await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();
 await expect(page.locator('.pi-forecast-context')).toContainText('Previsión aplicada');
 await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>window.scrollTo(0,0));
 expect(await page.locator('.design-workspace .hero').evaluate(el=>getComputedStyle(el).position)).toBe('static');
 await page.screenshot({path:dir+'/pi-optimized-1440.png',fullPage:true,animations:'disabled'});
 await page.getByRole('button',{name:'Menor Esfuerzo',exact:true}).click();
 await expect(page.locator('.pi-strategies button[aria-pressed=true]')).toHaveText('Menor Esfuerzo');
 await expect(page.getByRole('button',{name:'Quitar Previsión',exact:true})).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:dir+'/pi-optimized-390.png',fullPage:true,animations:'disabled'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.getByLabel('Runs',{exact:true}).fill('2001');
 await expect(page.getByRole('button',{name:'Quitar Previsión',exact:true})).toHaveCount(0);
 await expect(page.locator('.pi-forecast-strip')).toHaveCount(0);
 await page.getByLabel('Nombre del Plan',{exact:true}).fill('PI saved');
 await page.getByRole('button',{name:'Guardar Plan',exact:true}).click();
 await page.reload();
 await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();
 await expect(page.locator('.pi-strategies button[aria-pressed=true]')).toHaveText('Menor Esfuerzo');
 await expect(page.locator('.pi-metrics .pi-savings')).not.toHaveText('—');
 await expect(page.locator('.pi-forecast-strip')).toHaveCount(0);
});


test('accent choice persists and drives shared item hover without changing numeric copy style',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByLabel('Color de Acento').fill('#2478bd');await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#2478bd');await page.reload();await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#2478bd');const row=page.locator('.materials-pane .material-block tbody tr').first();const before=await row.locator('td').first().evaluate(el=>getComputedStyle(el).backgroundColor);await row.locator('td').nth(1).hover();expect(await row.locator('td').first().evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(before);await expect(row.locator('.value').first()).toHaveCSS('text-decoration-line','none');});


test('support typography is shared across all four workspace pages',async({page})=>{await seedDemo(page);await page.goto('/app.html');for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});for(const tab of ['Diseño','Planes','Panel','Ajustes']){await page.getByRole('button',{name:tab,exact:true}).click();const style=await page.locator('.clocks,.notice,p,small,label,.metrics>span:not(.price),.profit-kpis h3,.output-label').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&e.textContent?.trim()).map(e=>({text:e.textContent?.slice(0,80),size:getComputedStyle(e).fontSize,weight:getComputedStyle(e).fontWeight,style:getComputedStyle(e).fontStyle})));for(const v of style){expect(v.size,JSON.stringify(v)).toBe(width<=680?'13px':'14px');expect(v.weight,JSON.stringify(v)).toBe('500');expect(v.style,JSON.stringify(v)).toBe('normal');}}}});


test('settings tabs have complete borders and dashboard price editing uses aligned responsive groups',async({page})=>{
 const dir='visual-review';mkdirSync(dir,{recursive:true});
 await seedDemo(page);await page.goto('/app.html');
 for(const width of [1440,1024,390]){
  await page.setViewportSize({width,height:960});
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  const tabs=page.locator('.settings-nav button');await expect(tabs).toHaveCount(6);
  const geometry=await tabs.evaluateAll(nodes=>nodes.map(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return {text:n.textContent,borders:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],height:r.height,top:r.top,scroll:n.scrollHeight,client:n.clientHeight};}));
  expect(Math.max(...geometry.map(g=>g.top))-Math.min(...geometry.map(g=>g.top))).toBeLessThanOrEqual(1);
  for(const g of geometry){expect(g.borders,JSON.stringify(g)).toEqual(['1px','1px','1px','1px']);expect(g.height).toBeGreaterThanOrEqual(34);expect(g.height).toBeLessThanOrEqual(40);expect(g.scroll).toBeLessThanOrEqual(g.client+1);}
  await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();
  await page.screenshot({path:dir+'/settings-tabs-'+width+'.png',fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'Panel',exact:true}).click();
  const panel=page.locator('.dashboard-price-panel');await panel.locator('summary').click();
  await expect(panel.locator('.dashboard-price-entry')).toHaveCount(3);
  const rows=panel.locator('.dashboard-material-prices .ledger-row');expect(await rows.count()).toBeGreaterThan(0);
  const layout=await rows.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect(),a=n.querySelector('.item')!.getBoundingClientRect(),b=n.querySelector('.price')!.getBoundingClientRect(),v=n.querySelector('.price>.value')!.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,itemRight:a.right,priceLeft:b.left,priceRight:b.right,valueRight:v.right};}));
  for(const g of layout){expect(g.itemRight,JSON.stringify(g)).toBeLessThanOrEqual(g.priceLeft+1);expect(Math.abs(g.right-g.priceRight)).toBeLessThanOrEqual(1);}
  expect(new Set(layout.map(g=>Math.round(g.left))).size).toBe(width===390?1:width===1024?2:3);
  for(const a of layout)for(const b of layout)if(Math.abs(a.left-b.left)<1)expect(Math.abs(a.valueRight-b.valueRight)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await page.screenshot({path:dir+'/dashboard-prices-'+width+'.png',fullPage:true,animations:'disabled'});
  const first=rows.first();const price=first.locator('.price>.value');const previous=await price.textContent();await price.dblclick();await first.getByRole('textbox',{name:'Precio manual'}).fill('12345.67');await first.getByRole('textbox',{name:'Precio manual'}).press('Enter');await expect(first.locator('.price>.value')).toHaveText('12,345.67');await first.getByRole('button',{name:'Restaurar',exact:true}).click();await expect(first.locator('.price>.value')).toHaveText(previous!);
 }
});


test('grouped settings retain direct navigation and secondary active states',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();const nav=page.locator('.settings-nav'),sub=page.locator('.settings-subnav');await expect(nav.locator('button')).toHaveText(['Personajes','Inventario','Estaciones','Plan de Producción','Planetaria y Hielo','General']);await nav.getByRole('button',{name:'Inventario',exact:true}).click();await expect(page.locator('#settings-stock')).toBeVisible();await expect(sub.getByRole('button',{name:'Existencias',exact:true})).toHaveAttribute('aria-pressed','true');await sub.getByRole('button',{name:'Finanzas',exact:true}).click();await expect(nav.getByRole('button',{name:'Inventario',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('#settings-finance')).toBeVisible();await nav.getByRole('button',{name:'General',exact:true}).click();await expect(page.locator('#settings-appearance')).toBeVisible();await sub.getByRole('button',{name:'Respaldo',exact:true}).click();await expect(nav.getByRole('button',{name:'General',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('#settings-backup')).toBeVisible();await page.locator('.setup-metric').filter({hasText:'Precios'}).click();await expect(page.locator('#settings-finance')).toBeVisible();await expect(nav.getByRole('button',{name:'Inventario',exact:true})).toHaveAttribute('aria-pressed','true');await nav.getByRole('button',{name:'Plan de Producción',exact:true}).click();await expect(sub).toHaveCount(0);await expect(page.locator('#settings-planner')).toBeVisible();await expect(page.locator('.workspace-nav button')).toHaveCount(5);});
