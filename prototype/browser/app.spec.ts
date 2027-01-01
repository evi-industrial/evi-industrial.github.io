import {test,expect} from '@playwright/test';
async function setPlanReference(page:import('@playwright/test').Page,scope:string,value:string,tab:string){await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();const d=page.locator('.finance-plan-references');if(await d.getAttribute('open')===null)await d.locator('summary').click();await d.getByLabel('Alcance de la referencia',{exact:true}).selectOption(scope);await d.getByLabel('Referencia del alcance',{exact:true}).selectOption(value);await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('button',{name:tab,exact:true}).click();}

const demoWorkspace={version:1,settings:{language:'es',channel:'private-contract',stationId:'demo',inventoryConfirmed:true,prices:{16274:'120.00'}},draft:{runs:200,me:10,te:20,manual:{}},selectedId:null,plans:[]};
async function seedDemo(page:import('@playwright/test').Page){await page.addInitScript(w=>{if(!localStorage.getItem('eim.development.workspace.v1')&&!localStorage.getItem('eim.development.slice.v1'))localStorage.setItem('eim.development.workspace.v1',JSON.stringify(w));},demoWorkspace);}

test('Design ME/TE, icons, Dashboard and Settings share the same model',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  // Validate the exact image requests without relying on an external CDN in regression tests.
  await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#444"/></svg>'}));
  await seedDemo(page);await page.goto('/app.html');
  await expect(page.locator('.production img[data-item-icon]')).toHaveCount(1);
  await expect(page.locator('img[data-item-icon="4247"]')).toHaveAttribute('src','https://images.evetech.net/types/4247/icon?size=64');
  await expect(page.locator('.production img[data-item-icon="4315"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();
  await expect(page.locator('.blueprint-plan img[data-item-icon="4315"]')).toHaveAttribute('src','https://images.evetech.net/types/4315/bp?size=32');
  await page.getByRole('button',{name:'Materiales',exact:true}).click();
  const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'});
  await expect(helium.locator('img')).toHaveAttribute('src','https://images.evetech.net/types/16274/icon?size=32');
  const amount=async()=>{const text=await helium.locator('td').nth(1).innerText();return Number(text.replace(/[^0-9]/g,''));};
  expect(await amount()).toBe(21000);
  await page.getByLabel('ME',{exact:true}).fill('0');expect(await amount()).toBe(30000);
  const before=await page.locator('.output').innerText();
  await page.getByLabel('TE',{exact:true}).fill('0');expect(await amount()).toBe(30000);expect(await page.locator('.output').innerText()).not.toBe(before);
  await page.getByLabel('ME',{exact:true}).fill('10');
  const profit=await page.locator('.big').innerText();
  await helium.getByRole('button',{name:'120.00',exact:true}).dblclick();
  await page.getByRole('textbox',{name:'Precio manual'}).fill('0');
  await page.getByRole('textbox',{name:'Precio manual'}).press('Enter');
  await expect(page.locator('.big')).not.toHaveText(profit);
  const edited=await page.locator('.big').innerText();
  await page.getByRole('button',{name:'Resultados',exact:true}).click();
  await expect(page.locator('.dashboard-profit .big').first()).toHaveText(edited);
  await expect(page.getByText('Impuesto de venta',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();
 await page.getByLabel('Método de venta').selectOption('market-order');
  await page.getByRole('button',{name:'Resultados',exact:true}).click();
  await page.locator('.accounting-ledger>summary').click();await expect(page.getByText('Impuesto de venta',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Simular inventario confirmado').uncheck();
  await page.getByRole('button',{name:'Diseño',exact:true}).click();
  await expect(page.getByRole('button',{name:'Copiar Lista'})).toBeDisabled();
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('button',{name:'Design',exact:true}).click();
  await expect(page.getByRole('button',{name:'Materials',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('TE',{exact:true})).toHaveValue('0');
  await expect(helium.getByRole('button',{name:'0.00',exact:true})).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('unreadable development draft is never overwritten',async({page})=>{await page.addInitScript(()=>localStorage.setItem('eim.development.slice.v1','invalid-json'));await seedDemo(page);await page.goto('/app.html');await expect(page.getByRole('alert')).toContainText('Se conserva intacto');await expect(page.locator('.empty-plan')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('eim.development.slice.v1'))).toBe('invalid-json');});

test('Settings persists and active projects share one station allocation',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 const amount=async()=>Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''));
 await page.getByLabel('Nombre del Plan').fill('First');
 await page.getByRole('button',{name:'Empezar Proyecto'}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();await expect(page.getByRole('button',{name:'First',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await page.getByRole('button',{name:'Nuevo Plan',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Helium Fuel Block');await page.locator('.product-option').filter({hasText:'Helium Fuel Block'}).first().click();
 expect(await amount()).toBe(81000);
 await page.getByLabel('Nombre del Plan').fill('Second');
 await page.getByRole('button',{name:'Guardar Plan'}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await expect(page.getByRole('button',{name:'Second',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Estación de inventario').selectOption('demo-empty');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 expect(await amount()).toBe(81000);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Estación de inventario').selectOption('demo');
 await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();
 await expect(page.locator('.finance-reference-details')).not.toHaveAttribute('open','');
 await page.locator('.finance-reference-details>summary').click();
 await page.locator('.settings-prices').getByRole('button',{name:'120.00',exact:true}).dblclick();
 await page.getByRole('textbox',{name:'Precio manual'}).fill('140.00');
 await page.getByRole('textbox',{name:'Precio manual'}).press('Enter');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(helium.getByRole('button',{name:'140.00',exact:true})).toBeVisible();
 await helium.getByRole('button',{name:'140.00',exact:true}).dblclick();
 await page.getByRole('textbox',{name:'Precio manual'}).fill('0');
 await page.getByRole('textbox',{name:'Precio manual'}).press('Enter');
 await page.reload();
 await expect(helium.getByRole('button',{name:'0.00',exact:true})).toBeVisible();
 await helium.getByRole('button',{name:'Restaurar',exact:true}).click();
 await expect(helium.getByRole('button',{name:'140.00',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await expect(page.getByRole('button',{name:'First',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Second',exact:true})).toBeVisible();
});

test('published product selection, saved identity and live quotes do not leak demo values',async({page})=>{
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('Browser:',m.text());});
 page.on('pageerror',e=>console.log('Page error:',String(e)));
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 const requests:number[]=[];
 await page.route('https://esi.evetech.net/markets/**',async route=>{
  const id=Number(new URL(route.request().url()).searchParams.get('type_id'));requests.push(id);
  const row=(buy:boolean)=>({order_id:id*10+(buy?1:2),type_id:id,location_id:60003760,price:buy?50:60,is_buy_order:buy,volume_remain:100000});
  await route.fulfill({status:200,contentType:'application/json',headers:{'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+120000).toUTCString(),'access-control-allow-origin':'*','access-control-expose-headers':'x-pages,last-modified,expires'},body:JSON.stringify([row(true),row(false)])});
 });
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Rifter');
 await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();
 await expect(page.locator('.production h2')).toHaveText('Rifter');
 await expect(page.locator('.production img[data-item-icon="587"]')).toBeVisible();
 const trit=page.getByRole('row').filter({hasText:'Tritanium'});
 await expect(trit).toBeVisible();
 expect(Number((await trit.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(5760000);
 await expect(trit.getByRole('button',{name:'0.00*',exact:true})).toBeVisible();
 await expect(page.locator('.big')).toHaveText('—');
 await page.getByLabel('Nombre del Plan').fill('Rifter test');
 await page.getByRole('button',{name:'Guardar Plan'}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();
 await page.getByLabel('Fuente de precios').selectOption('live');
 try{await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible({timeout:20000});}catch(e){console.log('Quote request ids:',requests,'Settings:',await page.locator('main').innerText());throw e;}
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(trit.getByRole('button',{name:'50.00',exact:true})).toBeVisible();
 await page.getByLabel('Nombre del Plan').fill('Rifter test');
 await page.getByRole('button',{name:'Guardar Plan'}).click();
 await page.getByRole('button',{name:'Nuevo Plan',exact:true}).click();
 await expect(page.locator('.empty-plan')).toBeVisible();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await page.getByRole('button',{name:'Abrir',exact:true}).click();
 await expect(page.locator('.production h2')).toHaveText('Rifter');
 await page.reload();
 await expect(page.locator('.production h2')).toHaveText('Rifter');
 await expect(trit.getByRole('button',{name:'50.00',exact:true})).toBeVisible({timeout:20000});
 expect(requests).toContain(587);expect(requests).toContain(34);
});

test('Settings industrial profile changes shared material quantities, job time and fee ledger',async({page})=>{await page.route('https://esi.evetech.net/universe/ids/**',r=>{const names=r.request().postDataJSON() as string[];return r.fulfill({json:{systems:names.map(name=>({name,id:name==='HY-RWO'?30001159:name==='Fixture Reaction'?30000144:30000142}))},headers:{'access-control-allow-origin':'*'}});});await page.route('https://esi.evetech.net/universe/systems/**',r=>{const id=Number(new URL(r.request().url()).pathname.split('/').filter(Boolean).at(-1));return r.fulfill({json:{name:id===30001159?'HY-RWO':id===30000144?'Fixture Reaction':'Jita',security_status:id===30001159?-0.5:0.9},headers:{'access-control-allow-origin':'*'}});});
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await page.route('https://esi.evetech.net/markets/prices/**',r=>r.fulfill({json:[9848,44,3689,9832,16275,3683,16272,16273,16274].map(type_id=>({type_id,adjusted_price:1})),headers:{expires:new Date(Date.now()+120000).toUTCString(),'access-control-allow-origin':'*'}}));
 await page.route('https://esi.evetech.net/industry/systems/**',r=>r.fulfill({json:[{solar_system_id:30000142,cost_indices:[{activity:'manufacturing',cost_index:0.05}]}],headers:{expires:new Date(Date.now()+120000).toUTCString(),'access-control-allow-origin':'*'}}));
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();
 await page.getByText('Ajustes avanzados',{exact:true}).click();await page.getByLabel('Sistema Solar').fill('Jita');await page.getByLabel('Sistema Solar').press('Enter');await expect(page.locator('.system-lookup button')).toBeEnabled();
 await page.getByLabel('Runs máximos por trabajo').fill('100');
 await page.getByLabel('Bonus materiales estructura (%)').fill('1');
 await page.getByLabel('Industry (0–5)',{exact:true}).fill('5');
 await page.getByLabel('Impuesto estructura (%)').fill('1');
 await page.getByLabel('SCC (%)').fill('4');
 await page.getByLabel('Impuesto Alpha (%)').fill('0');
 await page.getByLabel('Otros impuestos (%)').fill('0');
 await page.getByRole('button',{name:'Aplicar perfil'}).click();
 await expect(page.getByText('Datos industriales de CCP recibidos',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 expect(Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(20190);
 await expect(page.locator('.output')).toContainText('Trabajos');
 await expect(page.locator('.design-workspace .hero > *')).toHaveCount(2);
 await page.locator('.design-cost-adjustments>summary').click();await expect(page.locator('.design-cost-adjustments').getByRole('button',{name:'20,600.00',exact:true})).toBeVisible();await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.accounting-ledger>summary').click();
 const sccLedger=page.locator('.ledger-installation').getByRole('row').filter({has:page.getByRole('cell',{name:'SCC',exact:true})});await expect(sccLedger.getByRole('cell',{name:'SCC',exact:true})).toBeVisible();
 await expect(page.locator('.installation-detail')).not.toHaveAttribute('open','');
 await page.locator('.installation-detail>summary').click();const sccDetail=page.locator('.installation-detail .kpi-breakdown-lines>div').filter({has:page.getByText('SCC',{exact:true})});await expect(sccDetail.getByText('SCC',{exact:true})).toBeVisible();await expect(sccDetail.locator('.value')).toHaveAttribute('title',(await sccLedger.locator('.value').getAttribute('title'))!);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();
 await page.getByRole('button',{name:'Quitar perfil'}).click();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 expect(Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(21000);
});

test('original blueprint list price, removal and restoration share the ledger',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Runs',{exact:true}).fill('450');
 await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();
 const bp=page.locator('.blueprint-plan');
 await expect(bp.getByRole('button',{name:'BPC',exact:true})).toHaveCount(0);
 await expect(bp.locator('[data-field="remaining"]')).toHaveText('1');
 await bp.getByRole('button',{name:'100.00',exact:true}).dblclick();await bp.getByRole('textbox',{name:'Precio manual'}).fill('1234');await bp.getByRole('textbox',{name:'Precio manual'}).press('Enter');
 await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.accounting-ledger>summary').click();await expect(page.locator('.expense-ledger').getByRole('button',{name:'1,234.00 ISK',exact:true})).toBeVisible();
 await expect(page.locator('.dashboard-price-panel')).toHaveCount(0);await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.locator('.design-cost-adjustments>summary').click();await expect(page.getByText('Costo adicional de planos',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();await bp.locator('tbody tr').hover();await bp.getByRole('button',{name:'Quitar Helium Fuel Block Blueprint',exact:true}).click();await expect(bp.locator('tbody tr')).toHaveCount(0);
 await page.reload();await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();await expect(bp.locator('tbody tr')).toHaveCount(0);
 await bp.getByRole('button',{name:'Restablecer Lista',exact:true}).click();await expect(bp.locator('[data-field="remaining"]')).toHaveText('1');await expect(bp.getByRole('button',{name:'1,234.00',exact:true})).toBeVisible();
});

test('component manufacturing recalculates materials and persists selected variant',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Orca');
 await page.locator('.product-option').filter({hasText:'Orca'}).first().click();
 await expect(page.locator('.production h2')).toHaveText('Orca');
 await page.getByLabel('Runs',{exact:true}).fill('1');
 const choice=page.locator('.material-tables .component-inline').first();
 await expect(choice).toBeVisible();
 const originalSize=page.viewportSize()!;for(const width of [1920,1440,1024,390]){await page.setViewportSize({width,height:960});const layout=await choice.evaluate(button=>{const line=button.closest('.material-name-line')!,item=line.querySelector('.item')!,b=button.getBoundingClientRect(),i=item.getBoundingClientRect(),r=line.getBoundingClientRect();return {center:Math.abs((b.top+b.bottom-i.top-i.bottom)/2),gap:b.left-i.right,overflow:b.right-r.right};});expect(layout.center).toBeLessThanOrEqual(2);expect(layout.gap).toBeGreaterThanOrEqual(-1);expect(layout.overflow).toBeLessThanOrEqual(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}await page.setViewportSize(originalSize);
 const before=await page.locator('.material-tables').innerText();
 await choice.click();
 await expect(page.locator('.material-tables')).not.toHaveText(before);
 await expect(page.locator('.big')).toHaveText('—');
 await page.reload();
 await expect(page.locator('.material-tables')).not.toHaveText(before);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Simular inventario confirmado').uncheck();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(page.getByRole('button',{name:'Copiar Lista'})).toBeDisabled();
});

test('PI and ice forecasts use shortages without crediting inventory',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('button',{name:'Planetary',exact:true}).click();
 await page.getByLabel('Personaje Planetario',{exact:true}).fill('Manual pilot');
 await page.getByRole('button',{name:'Añadir Personaje'}).click();
 await expect(page.locator('.planet-capacity-metrics>div').nth(2).getByText('6',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('button',{name:'Hielo',exact:true}).click();await page.getByLabel('Eficiencia de reprocesado',{exact:true}).fill('90.6');await page.getByLabel('Eficiencia de reprocesado',{exact:true}).press('Enter');await page.getByRole('button',{name:'Materiales',exact:true}).click();
 
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'}).first();
 const before=await helium.locator('td').nth(1).innerText();
 await page.getByRole('button',{name:'Hielo',exact:true}).click();
 await expect(page.locator('.ice-recommendations tbody tr').first()).toBeVisible();
 const ice=page.locator('.ice-pane .ice-summary');
 await expect(ice.getByRole('button',{name:'48',exact:true})).toBeVisible();
 await ice.getByRole('button',{name:'Copiar hielo'}).click();
 await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toContain('Compressed Clear Icicle IV-Grade 48');await expect(ice.locator('.ice-recommendations [data-type-id="28436"]')).toHaveText('Compressed Clear Icicle IV-Grade');await expect(ice.locator('.ice-forecast').getByText('Helium Isotopes',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Materiales',exact:true}).click();
 expect(await helium.locator('td').nth(1).innerText()).toBe(before);
 await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();
 await page.getByRole('button',{name:'Maximizar Ahorro',exact:true}).click();
 await expect(page.locator('.pi-price-status')).toHaveCount(0);await page.locator('.data-status summary').click();const notice=page.locator('.data-status-entry').filter({hasText:'Plan planetario pendiente'});await expect(notice).toContainText('Faltan precios planetarios.');await notice.getByRole('button',{name:'Ver',exact:true}).click();await expect(page.locator('.pi-pane')).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Hielo',exact:true}).click();
 await expect(page.locator('.ice-recommendations tbody tr').first()).toBeVisible();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Simular inventario confirmado').uncheck();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await page.getByRole('button',{name:'Hielo',exact:true}).click();
 await expect(page.locator('.acquisition-pane:not([hidden]) .acquisition-content').getByText('Inventario pendiente de confirmar.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Copiar hielo'})).toBeDisabled();
});

test('actual purchases replace reference cost only after receipt and do not create physical stock',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Resultados',exact:true}).click();
 const panel=page.locator('.purchase-panel');await panel.getByRole('button',{name:'Registrar compra'}).click();
 await panel.getByLabel('Material comprado',{exact:true}).selectOption('16274');
 await panel.getByLabel('Cantidad comprada',{exact:true}).fill('100');
 await panel.getByLabel('Precio unitario pagado',{exact:true}).fill('200');
 await panel.getByLabel('Comisiones pagadas (total)',{exact:true}).fill('10');
 await panel.getByRole('button',{name:'Guardar compra'}).click();
 await expect(panel.getByText('Rentabilidad pendiente de conciliar compras.',{exact:false})).toBeVisible();
 await expect(page.locator('.dashboard-profit .big').first()).toHaveText('—');
 await panel.getByRole('button',{name:'En tránsito',exact:true}).click();
 await expect(panel.getByText('Rentabilidad pendiente de conciliar compras.',{exact:false})).toHaveCount(0);
 await page.locator('.accounting-ledger>summary').click();await expect(page.locator('.ledger')).toContainText('Compra registrada');
 await expect(page.locator('.ledger')).toContainText('Comisión de compra');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 const row=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 expect(Number((await row.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(21000);
 await page.reload();await page.getByRole('button',{name:'Resultados',exact:true}).click();
 await expect(panel.getByRole('button',{name:'Recibido',exact:true})).toBeVisible();
 await expect(panel.getByRole('button',{name:'20,010.00 ISK',exact:true}).first()).toBeVisible();await expect(panel.locator('.purchase-records th')).toHaveText(['Material','Cantidad','Precio U','Comisiones','Pagado','Conciliado','Recepción','']);
});

test('manual station observations update missing stock and keep purchase evidence separate',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 const form=async(q:string)=>{
  await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByRole('button',{name:'Importar lista',exact:true}).click();
  await page.getByLabel('Nombre de estación',{exact:true}).fill('Test station');
  await page.getByLabel('Lista completa de materiales',{exact:true}).fill(q);
  await page.getByLabel('Confirmo que esta lista contiene todos los materiales de la estación',{exact:true}).check();
  await page.getByRole('button',{name:'Aplicar inventario',exact:true}).click();
 };
 await form('Helium Isotopes 60000\nLiquid Ozone 63000');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 expect(Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(21000);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await form('Helium Isotopes 70000\nLiquid Ozone 63000');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 expect(Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(11000);
 await page.getByRole('button',{name:'Resultados',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Última revisión de inventario'})).toBeVisible();
 await expect(page.getByRole('button',{name:'+10,000',exact:true})).toBeVisible();
 await expect(page.locator('.purchase-panel')).not.toContainText('Compra registrada ·');
 await page.reload();
 await expect(page.locator('.notice')).toHaveCount(0);
 expect(Number((await helium.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(11000);
});
test('Finance settings apply only applicable fees and persist',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();
 const f=page.locator('.finance-editor');
 await f.getByLabel('Método de compra',{exact:true}).selectOption('buy-order');await f.locator('.finance-manual>summary').click();
 const feeInput=f.getByLabel('Coste total contrato privado',{exact:true});await feeInput.fill('1234');await expect(feeInput).toHaveValue('1,234');
 await f.getByText('Otros Gastos',{exact:true}).click();await f.getByLabel('Transporte previsto por plan',{exact:true}).fill('500');
 await f.getByRole('button',{name:'Aplicar finanzas',exact:true}).click();
 await f.locator('.finance-manual>summary').click();await expect(feeInput).toHaveValue('1,234.00');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eim.development.workspace.v1')??'{}').settings?.finance?.privateContractFee)).toBe('1234');
 await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.accounting-ledger>summary').click();
 await expect(page.locator('.ledger')).toContainText('Comisión orden de compra');
 const expenses=page.locator('.expense-ledger'),brokerRows=expenses.locator('.expense-broker-group tr');
 await expect(expenses.locator('thead th')).toHaveCount(3);
 await expect(expenses.locator('.expense-group-label')).toHaveCount(1);
 expect(await brokerRows.count()).toBeGreaterThan(1);
 await expect(expenses.locator('.expense-group-label')).toHaveAttribute('rowspan',String(await brokerRows.count()));
 const axes=await brokerRows.evaluateAll(rows=>rows.map(row=>({item:row.querySelector('.expense-item .item')!.getBoundingClientRect().left,amount:row.lastElementChild!.getBoundingClientRect().right})));
 expect(Math.max(...axes.map(x=>x.item))-Math.min(...axes.map(x=>x.item))).toBeLessThanOrEqual(1);
 expect(Math.max(...axes.map(x=>x.amount))-Math.min(...axes.map(x=>x.amount))).toBeLessThanOrEqual(1);

 await expect(page.locator('.ledger')).not.toContainText('Transporte');
 await page.getByRole('checkbox',{name:/Usar transporte manual/}).check();await expect(page.locator('.ledger')).toContainText('Transporte');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();const ship=page.locator('.materials-pane').getByRole('checkbox',{name:/^Enviar /}).first();await ship.check();await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.getByRole('checkbox',{name:/Usar transporte manual/})).not.toBeChecked();await page.locator('.accounting-ledger>summary').click();await expect(page.locator('.ledger')).not.toContainText('Transporte');await page.getByRole('button',{name:'Diseño',exact:true}).click();await ship.uncheck();await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.accounting-ledger>summary').click();
 await expect(page.locator('.ledger')).not.toContainText('Impuesto de venta');
 await expect(page.locator('.ledger'),await page.locator('.ledger').innerText()).toContainText('1,234.00 ISK');
 await expect(page.locator('.ledger').getByRole('button',{name:'1,234.00 ISK',exact:true})).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();
 await f.locator('.finance-manual>summary').click();await expect(f.getByLabel('Coste total contrato privado',{exact:true})).toHaveValue('1,234.00');
});

test('Dashboard manual reference override updates Design without altering recorded purchase costs',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Resultados',exact:true}).click();
 await expect(page.locator('.dashboard-price-panel')).toHaveCount(0);await page.getByRole('button',{name:'Diseño',exact:true}).click();
 const row=page.locator('.materials-pane tbody tr').filter({hasText:'Helium Isotopes'});
 await row.getByRole('button',{name:'120.00',exact:true}).dblclick();
 await row.getByRole('textbox',{name:'Precio manual'}).fill('180');await row.getByRole('textbox',{name:'Precio manual'}).press('Enter');
 await expect(row.getByRole('button',{name:'180.00',exact:true})).toBeVisible();await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.accounting-ledger>summary').click();await expect(page.locator('.ledger-materials tbody tr').filter({hasText:'Helium Isotopes'})).toHaveCount(1);await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(row.getByRole('button',{name:'180.00',exact:true})).toBeVisible();
});

test('active projects share stock in chosen priority and record comparable observations',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 const stock=async(q:number)=>{
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByRole('button',{name:'Importar lista',exact:true}).click();
  await page.getByLabel('Nombre de estación',{exact:true}).fill('Shared station');
  await page.getByLabel('Lista completa de materiales',{exact:true}).fill('Helium Isotopes '+q);
  await page.getByLabel('Confirmo que esta lista contiene todos los materiales de la estación',{exact:true}).check();
  await page.getByRole('button',{name:'Aplicar inventario',exact:true}).click();
 };
 await stock(60000);
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await page.getByLabel('Nombre del Plan').fill('First project');
 await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();
 await stock(70000);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 const project=page.locator('.active-projects .plan-entry').filter({hasText:'First project'});
 await expect(project.locator('.project-review')).toContainText('Última revisión');
 await expect(project.locator('.project-review')).toContainText('+10,000');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await page.getByRole('button',{name:'Nuevo Plan',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Helium Fuel Block');await page.locator('.product-option').filter({hasText:'Helium Fuel Block'}).first().click();
 await page.getByLabel('Nombre del Plan').fill('Second project');
 await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await page.getByRole('button',{name:'Subir prioridad Second project',exact:true}).click();
 await expect(page.locator('.active-projects .plan-entry').first()).toContainText('Second project');
 await page.locator('.active-projects .plan-entry').first().getByRole('button',{name:'Pausar',exact:true}).click();
 await expect(page.locator('.active-projects .plan-entry')).toHaveCount(1);
 await expect(page.locator('.active-projects .plan-entry').first()).toContainText('First project');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await page.locator('.saved-plans .plan-entry').filter({hasText:'Second project'}).getByRole('button',{name:'Activar',exact:true}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await expect(page.locator('.active-projects .plan-entry')).toHaveCount(2);
});

test('compact account header and mobile layouts remain usable',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 await expect(page.locator('.header-account')).toContainText('Iniciar Sesión');
 await expect(page.locator('.clocks')).toContainText('EVE');
 await page.getByRole('button',{name:'Abrir personajes',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Personajes',exact:true})).toBeVisible();
 for(const name of ['Diseño','Planetary','Planes','Resultados','Ajustes']){
  if(name==='Planes'){await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();}else await page.getByRole('button',{name,exact:true}).click();
  const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!e.closest('.table-wrap');}).slice(0,10).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))}));expect(geometry.width,JSON.stringify({name,...geometry})).toBeLessThanOrEqual(391);
 }
});

test('workspace backup downloads, refuses overwrite, and restores paused plans in an empty browser',async({page,browser})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Nombre del Plan').fill('Backup fixture');
 await page.getByRole('button',{name:'Guardar Plan',exact:true}).click();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Respaldo',exact:true}).click();
 const backup=page.locator('.backup-panel');
 const downloadPromise=page.waitForEvent('download');await backup.getByRole('button',{name:'Exportar datos'}).click();const download=await downloadPromise;
 const file=await download.path();expect(file).toBeTruthy();
 await backup.getByLabel('Revisar copia JSON').setInputFiles(file!);
 await expect(backup.getByText('1 planes recuperables',{exact:false})).toBeVisible();
 await expect(backup.getByRole('button',{name:'Restaurar copia'})).toBeDisabled();
 const fresh=await browser.newContext({baseURL:new URL(page.url()).origin});
 try{
  const p=await fresh.newPage();await p.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
  await p.goto('/app.html');await p.getByRole('button',{name:'Ajustes',exact:true}).click();await p.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await p.locator('.settings-subnav').getByRole('button',{name:'Respaldo',exact:true}).click();
 const panel=p.locator('.backup-panel');
  await panel.getByLabel('Revisar copia JSON').setInputFiles(file!);await panel.getByRole('button',{name:'Restaurar copia'}).click();
  await p.getByRole('button',{name:'Ajustes',exact:true}).click();await p.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await p.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await p.getByRole('button',{name:'Planes',exact:true}).click();
  await expect(p.locator('.plan-entry').filter({hasText:'Backup fixture'})).toContainText('Revisión pendiente');
  await p.getByRole('button',{name:'Abrir',exact:true}).click();
  await expect(p.getByRole('button',{name:'Empezar Proyecto',exact:true})).toBeDisabled();
  await expect(p.getByRole('button',{name:'Copiar Lista',exact:true})).toBeDisabled();
 }finally{await fresh.close();}
});

test('portfolio totals reflect saved projects and one shared inventory',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Nombre del Plan').fill('First balance');await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 const balance=page.locator('.portfolio-summary');await expect(balance).toBeVisible();
 const first=await balance.locator('.portfolio-profit').innerText();expect(first).not.toBe('—');
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('button',{name:'Nuevo Plan',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Helium Fuel Block');await page.locator('.product-option').filter({hasText:'Helium Fuel Block'}).first().click();await page.getByLabel('Nombre del Plan').fill('Second balance');await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();
 await expect(balance.locator('.heading>small')).toContainText('2 / 2');await expect(balance.locator('.portfolio-profit')).not.toHaveText(first);
 await page.locator('.plan-entry').filter({hasText:'Second balance'}).getByRole('button',{name:'Pausar',exact:true}).click();await expect(balance.locator('.portfolio-profit')).toHaveText(first);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Simular inventario confirmado').uncheck();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();await expect(balance.locator('.portfolio-profit')).toHaveText('—');await expect(balance.locator('.portfolio-kpis>div').nth(0)).toContainText('—');await expect(balance.locator('.portfolio-kpis>div').nth(1).locator('.value')).toBeVisible();
});

test('financial disclosure uses one material row and exact copyable cost columns',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.locator('.accounting-ledger')).not.toHaveAttribute('open','');await page.locator('.accounting-ledger>summary').click();
 const row=page.locator('.ledger-materials tbody tr').filter({hasText:'Helium Isotopes'});await expect(row).toHaveCount(1);await expect(row.locator('img[data-item-icon="16274"]')).toHaveCount(1);
 await expect(row.getByRole('button',{name:'7,200,000.00',exact:true})).toBeVisible();await expect(row.getByRole('button',{name:'2,520,000.00',exact:true})).toBeVisible();
 await row.getByRole('button',{name:'7,200,000.00',exact:true}).click();await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('7200000.00');
});

test('US formatting groups during typing and preserves raw numeric calculations in both languages',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 const runs=page.getByLabel('Runs',{exact:true});
 await runs.fill('');await runs.pressSequentially('1234');await expect(runs).toHaveValue('1,234');
 await expect(page.locator('.output')).toContainText('49,360');
 const row=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 await row.getByRole('button',{name:'120.00',exact:true}).dblclick();
 const price=row.getByRole('textbox',{name:'Precio manual'});await price.fill('');await price.pressSequentially('1234567.89');await expect(price).toHaveValue('1,234,567.89');await price.press('Enter');
 const shown=row.getByRole('button',{name:'1,234,567.89',exact:true});await expect(shown).toBeVisible();
 await shown.click();await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('1234567.89');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();
 await page.getByRole('button',{name:'Design',exact:true}).click();await expect(runs).toHaveValue('1,234');await expect(page.locator('.output')).toContainText('49,360');await expect(shown).toBeVisible();
});

test('material summary uses the same shortages and canonical list as the tables',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 const summary=page.locator('.materials-pane .requirement-summary');
 await expect(summary.locator('.summary-progress strong')).toHaveText('1 / 9');
 const helium=summary.locator('.summary-list>div').filter({hasText:'Helium Isotopes'});
 await expect(helium.getByRole('button',{name:'21,000',exact:true})).toBeVisible();
 await expect(summary.locator('.complete-list')).toContainText('Liquid Ozone');
 await summary.getByRole('button',{name:'Copiar Lista',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toContain('Helium Isotopes 21000');
 expect(await page.evaluate(()=>navigator.clipboard.readText())).toContain('Liquid Ozone 1');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();
 await page.getByLabel('Simular inventario confirmado').uncheck();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(summary.locator('.summary-progress strong')).toHaveText('— / 9');
 await expect(summary.getByRole('button',{name:'Copiar Lista',exact:true})).toBeDisabled();
 await expect(page.locator('.material-state.unknown')).toHaveCount(9);
});


test('Obsidian controls stay upright, clamp bounds, and support product keyboard navigation',async({page})=>{
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await seedDemo(page);await page.goto('/app.html');
 const search=page.getByRole('textbox',{name:'Buscar Producto'});await search.fill('Rifter');
 await expect(page.locator('.product-results')).toBeVisible();await expect(page.locator('.product-results button').filter({hasText:'Cerrar'})).toHaveCount(0);
 await page.locator('.production-heading').click();await expect(page.locator('.product-results')).toHaveCount(0);
 await search.fill('Rifter');await search.press('ArrowDown');await search.press('ArrowUp');await search.press('Enter');await expect(page.locator('.product-results')).toHaveCount(0);await expect(page.locator('.production-heading h2')).toContainText('Rifter');
 const me=page.getByLabel('ME',{exact:true});await me.fill('99');await expect(me).toHaveValue('10');
 const te=page.getByLabel('TE',{exact:true});await te.fill('99');await expect(te).toHaveValue('20');
 const runs=page.getByLabel('Runs',{exact:true});await runs.fill('9999999');await expect(runs).toHaveValue('1,000,000');await runs.fill('200');await runs.blur();
 await expect(page.locator('.design-workspace .hero > *')).toHaveCount(2);
 await expect(page.locator('.production')).toHaveCSS('background-color','rgb(13, 13, 13)');
 const copyable=page.locator('.production .value').first();await copyable.hover();await expect(copyable).toHaveCSS('text-decoration-line','none');
 const italic=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).fontStyle!=='normal').length);expect(italic).toBe(0);
});


test('prices auto-save on blur, cancel on Escape, and restore with stable controls',async({page})=>{await seedDemo(page);await page.goto('/app.html');const row=page.locator('.materials-pane tr').filter({hasText:'Helium Isotopes'});await row.getByRole('button',{name:'120.00',exact:true}).dblclick();const field=row.getByRole('textbox',{name:'Precio manual'});await field.fill('155.25');await expect(row.getByRole('button',{name:'Guardar',exact:true})).toHaveCount(0);await page.locator('.production h2').click();await expect(row.getByRole('button',{name:'155.25',exact:true})).toBeVisible();await page.reload();await expect(row.getByRole('button',{name:'155.25',exact:true})).toBeVisible();await row.getByRole('button',{name:'155.25',exact:true}).dblclick();await field.fill('999');await field.press('Escape');await expect(row.getByRole('button',{name:'155.25',exact:true})).toBeVisible();await page.getByRole('button',{name:'Restablecer precios',exact:true}).click();await expect(row.getByRole('button',{name:'120.00',exact:true})).toBeVisible();await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();await expect(page.getByRole('button',{name:'Planetary Industry',exact:true})).toBeVisible();await page.locator('.language-toggle').getByRole('button',{name:'ES',exact:true}).click();await expect(page.getByRole('button',{name:'Industria Planetaria',exact:true})).toBeVisible();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Rifter');await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();await expect(page.locator('.requirement-tabs button:not(.table-action)')).toHaveCount(2);await expect(page.getByRole('button',{name:'Hielo',exact:true})).toHaveCount(0);});


test('ice tab calculates from inline yield and hidden purchase rows restore without changing physical requirements',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Hielo',exact:true}).click();await page.getByLabel('Eficiencia de reprocesado',{exact:true}).fill('90.6');await page.getByLabel('Eficiencia de reprocesado',{exact:true}).press('Enter');await expect(page.locator('.ice-recommendations tbody tr').first()).toBeVisible();await page.getByRole('button',{name:'Materiales',exact:true}).click();const row=page.locator('.materials-pane tbody tr').filter({hasText:'Robotics'});const profit=await page.locator('.big').innerText();await row.hover();await row.getByRole('button',{name:'Quitar Robotics',exact:true}).click();await expect(row).toHaveCount(0);await expect(page.locator('.big')).toHaveText(profit);await page.reload();await expect(row).toHaveCount(0);await page.getByRole('button',{name:'Restablecer precios',exact:true}).click();await expect(row).toBeVisible();});


test('copy confirmation stays next to click and material reset stays in category header',async({page})=>{await seedDemo(page);await page.goto('/app.html');const reset=page.getByRole('button',{name:'Restablecer precios',exact:true});await expect(reset).toBeHidden();const row=page.locator('.materials-pane tbody tr').filter({hasText:'Robotics'});const value=row.locator('td').nth(1).getByRole('button');await value.scrollIntoViewIfNeeded();const r=(await value.boundingBox())!;await page.mouse.click(r.x+r.width/2,r.y+r.height/2);const toast=page.locator('.copy-toast');await expect(toast).toHaveText('Copiado');const tr=(await toast.boundingBox())!;expect(Math.abs(tr.y+tr.height/2-(r.y+r.height/2))).toBeLessThan(3);expect(tr.x).toBeGreaterThan(r.x+r.width/2);await row.hover();await row.getByRole('button',{name:'Quitar Robotics',exact:true}).click();await expect(reset).toBeVisible();await expect(page.locator('.material-block-head').filter({has:reset})).toHaveCount(1);await reset.click();await expect(row).toBeVisible();await expect(reset).toBeHidden();});

test('PI purchase exclusions persist and reset without changing forecast cost',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();await page.getByRole('button',{name:'Maximizar Ahorro',exact:true}).click();const purchases=page.locator('.pi-purchases');await expect(purchases.locator('tbody tr').first()).toBeVisible();const count=await purchases.locator('tbody tr').count();const cost=await page.locator('.pi-metrics .pi-metric strong').allTextContents();const row=purchases.locator('tbody tr').first();await row.hover();await row.locator('.action-remove').click();await expect(purchases.locator('tbody tr')).toHaveCount(count-1);await expect(page.locator('.pi-metrics .pi-metric strong')).toHaveText(cost);await page.reload();await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();await expect(purchases.locator('tbody tr')).toHaveCount(count-1);await purchases.getByRole('button',{name:'Restablecer compras PI'}).click();await expect(purchases.locator('tbody tr')).toHaveCount(count);await purchases.getByRole('button',{name:'Excluir todas las compras PI'}).click();await expect(purchases.locator('tbody tr')).toHaveCount(0);await expect(page.locator('.pi-metrics .pi-metric strong')).toHaveText(cost);await purchases.getByRole('button',{name:'Restablecer compras PI'}).click();await expect(purchases.locator('tbody tr')).toHaveCount(count);});


test('ice yield has one editor and is capped at 90.6 with one decimal',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Hielo',exact:true}).click();const field=page.getByLabel('Eficiencia de reprocesado',{exact:true});await expect(page.locator('.ice-pane .acquisition-content > .ice-efficiency')).toBeVisible();await expect(page.locator('.requirement-summary .ice-efficiency')).toHaveCount(0);await field.fill('99.9');await expect(field).toHaveValue('90.6');await field.press('ArrowUp');await expect(field).toHaveValue('90.6');await field.press('End');await field.press('7');await expect(field).toHaveValue('90.6');await field.press('ArrowDown');await expect(field).toHaveValue('90.5');await field.press('ArrowUp');await field.press('Enter');await page.reload();await page.getByRole('button',{name:'Hielo',exact:true}).click();await expect(field).toHaveValue('90.6');await expect(page.locator('.ice-pane .ice-efficiency input[role=spinbutton]')).toHaveCount(1);await page.getByRole('button',{name:'Ajustes',exact:true}).click();await expect(page.locator('.settings-nav').getByRole('button',{name:'Hielo',exact:true})).toHaveCount(0);await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();await page.locator('.facility-tabs').getByRole('button',{name:'Reprocesado',exact:true}).click();await expect(page.getByLabel('Eficiencia de Hielo (%)',{exact:true})).toHaveCount(0);});


test('ice summary uses shared table layers and contains every recommended ice and forecast output',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Hielo',exact:true}).click();const field=page.getByLabel('Eficiencia de reprocesado',{exact:true});await field.fill('90.6');await field.press('Enter');const summary=page.locator('.ice-summary');await expect(summary.locator('.ice-recommendations tbody tr').first()).toBeVisible();await expect(summary.locator('.ice-forecast tbody tr').first()).toBeVisible();await expect(summary.locator('th')).toHaveText(['Hielo','Cantidad','Material','Previsto']);await expect(page.locator('.ice-pane .acquisition-content table')).toHaveCount(1);await expect(summary.getByRole('button',{name:'Copiar hielo'})).toBeEnabled();const geometry=await summary.evaluate(el=>({header:getComputedStyle(el.querySelector('.material-block-head')!).backgroundColor,column:getComputedStyle(el.querySelector('th')!).backgroundColor,forecast:getComputedStyle(el.querySelector('.ice-forecast-heading')!).backgroundColor}));expect(geometry.header).toBe(geometry.forecast);expect(geometry.column).not.toBe(geometry.header);await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();await expect(summary.locator('th')).toHaveText(['Ice','Amount','Material','Forecast']);await expect(summary.getByText('Forecast Yield',{exact:true})).toBeVisible();for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});const overflow=await page.locator('.ice-pane').evaluate(el=>el.scrollWidth-el.clientWidth);expect(overflow).toBeLessThanOrEqual(1);}});


test('live market recovers after backoff without demo prices or premature retry',async({page})=>{
 let available=false,requests=0;await page.clock.install();
 await page.route('https://esi.evetech.net/markets/**',async route=>{requests++;if(!available)return route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:''});const id=Number(new URL(route.request().url()).searchParams.get('type_id'));return route.fulfill({json:[{order_id:id,type_id:id,location_id:60003760,price:50,is_buy_order:true,volume_remain:100}],headers:{'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+300000).toUTCString(),'access-control-allow-origin':'*','access-control-expose-headers':'x-pages,last-modified,expires'}});});
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await page.getByLabel('Fuente de precios').selectOption('live');
 await expect(page.getByText('No se pudo verificar Jita. Precios pendientes.',{exact:true})).toBeVisible({timeout:20000});
 available=true;const before=requests;
 await page.clock.fastForward(61000);expect(requests).toBe(before);await page.locator('#settings-finance').getByRole('button',{name:'Consultar Precios',exact:true}).click();await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible({timeout:20000});const refreshed=requests;await page.clock.fastForward(3*3600000);expect(requests).toBe(refreshed);await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(page.locator('.materials-pane tbody tr').filter({hasText:'Robotics'}).getByRole('button',{name:'50.00',exact:true})).toBeVisible();
});


test('stock settings shows physical and reserved stock from active saved plans',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Nombre del Plan').fill('Stock test');await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();const stock=page.locator('.stock-panel');await stock.getByLabel('Buscar material',{exact:true}).fill('Helium Isotopes');const row=stock.locator('tbody tr');await expect(row).toHaveCount(1);await expect(row.locator('td').nth(1)).toHaveText('60,000');await expect(row.locator('td').nth(2)).toHaveText('60,000');await expect(row.locator('td').nth(3)).toHaveText('0');});


test('dashboard uses shared profit and material table headers, including narrow project cards',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Nombre del Plan').fill('Compact project');await page.getByRole('button',{name:'Empezar Proyecto',exact:true}).click();await expect(page.locator('.dashboard-profit .profit-kpis').first().locator('h3')).toHaveText(['Costo Total del Proyecto','Costo de Bolsillo','Recibes al Vender','Costos de Instalación']);await expect(page.locator('main > .dashboard-profit')).toBeVisible();await expect(page.locator('.active-projects')).toHaveCount(0);await page.locator('.accounting-ledger>summary').click();await expect(page.locator('.ledger-materials .material-block-head')).toHaveText('Costos de Materiales');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();await expect(page.locator('.project-card-metrics progress')).toBeVisible();for(const width of [1440,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}});


test('global reference price uses the same requirements and respects per-plan override',async({page})=>{await seedDemo(page);await page.goto('/app.html');const material=page.locator('.materials-pane tbody tr').filter({hasText:'Helium Isotopes'});await expect(material.getByRole('button',{name:'120.00',exact:true})).toBeVisible();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await page.locator('.finance-reference-details>summary').click();const row=page.locator('.settings-prices tbody tr').filter({hasText:'Helium Isotopes'});await row.getByRole('button',{name:'120.00',exact:true}).dblclick();await row.getByRole('textbox',{name:'Precio manual'}).fill('160.00');await row.getByRole('textbox',{name:'Precio manual'}).press('Enter');await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(material.getByRole('button',{name:'160.00',exact:true})).toBeVisible();await material.getByRole('button',{name:'160.00',exact:true}).dblclick();await material.getByRole('textbox',{name:'Precio manual'}).fill('190.00');await material.getByRole('textbox',{name:'Precio manual'}).press('Enter');await page.getByRole('button',{name:'Ajustes',exact:true}).click();if(await page.locator('.finance-reference-details').getAttribute('open')===null)await page.locator('.finance-reference-details>summary').click();await row.getByRole('button',{name:'Restaurar Helium Isotopes',exact:true}).click();await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(material.getByRole('button',{name:'190.00',exact:true})).toBeVisible();await material.getByRole('button',{name:'Restaurar',exact:true}).click();await expect(material.getByRole('button',{name:'100.00',exact:true})).toBeVisible();});

test('home and profile navigation preserve draft, cash and economic values are distinguished',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Runs',{exact:true}).fill('123');
 await page.getByRole('button',{name:'Resultados',exact:true}).click();
 await expect(page.locator('.dashboard-profit .profit-context')).toContainText('Retorno de Inversión');
 await expect(page.locator('.dashboard-profit .profit-kpis>div')).toHaveCount(4);await expect(page.locator('.financial-hero-pair h2')).toHaveText(['Rentabilidad Estimada','Beneficio de Caja']);await expect(page.locator('.margin-review-metrics>div')).toHaveCount(3);await page.locator('.accounting-ledger>summary').click();await page.locator('.ledger-cash-flow>summary').click();await expect(page.locator('.ledger-cash-flow')).toContainText('Dinero ya pagado');await expect(page.locator('.ledger-cash-flow')).toContainText('Flujo neto desde ahora');await expect(page.locator('.ledger-cash-flow')).toContainText('Flujo neto del proyecto');
 await page.locator('.header-account .profile-link').click();await expect(page.getByRole('heading',{name:'Personajes',exact:true})).toBeVisible();
 await page.locator('.brand-home').click();await expect(page.getByLabel('Runs',{exact:true})).toHaveValue('123');
});

test('dashboard exposes physical cargo and break-even without silently charging freight',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Resultados',exact:true}).click();
 await page.locator('.sale-adjustments>summary').click();await expect(page.locator('.sale-adjustments').getByRole('button',{name:'Usar Break-even',exact:true})).toBeVisible();
 const profit=await page.locator('.dashboard-profit .big').allTextContents();
 await expect(page.locator('.courier-panel .courier-metrics')).toContainText('Volumen');await expect(page.locator('.courier-breakdown')).toHaveCount(0);await page.getByRole('button',{name:'Diseño',exact:true}).click();const checks=page.locator('.materials-pane').getByRole('checkbox',{name:/^Enviar /});await checks.first().check();await checks.nth(1).check();await checks.first().uncheck();await expect(checks.nth(1)).toBeChecked();await checks.nth(1).uncheck();await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.locator('.dashboard-profit .big')).toHaveText(profit);
});

test('sale choice and individual courier selection persist',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');const item=page.locator('.materials-pane').getByRole('checkbox',{name:'Enviar Helium Isotopes',exact:true});await item.check();await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.locator('.courier-metrics>div').last()).toContainText('1');await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(item).toBeChecked();await item.uncheck();await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.locator('.sale-adjustments>summary').click();const b=page.getByRole('button',{name:'Usar Break-even',exact:true});await b.click();await expect(b).toHaveAttribute('aria-pressed','true');await page.reload();await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.locator('.sale-adjustments')).not.toHaveAttribute('open','');await page.locator('.sale-adjustments>summary').click();await expect(b).toHaveAttribute('aria-pressed','true');
});

test('market prices stay cached through navigation and repeated manual refresh',async({page})=>{
 const counts=new Map<number,number>();await page.route('https://esi.evetech.net/markets/**/orders/**',async r=>{const id=Number(new URL(r.request().url()).searchParams.get('type_id'));counts.set(id,(counts.get(id)??0)+1);return r.fulfill({headers:{'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+300000).toUTCString(),'access-control-allow-origin':'*','access-control-expose-headers':'x-pages,last-modified,expires'},json:[{order_id:id,type_id:id,location_id:60003760,price:100,is_buy_order:true,volume_remain:100000},{order_id:id+1000000,type_id:id,location_id:60003760,price:175,is_buy_order:false,volume_remain:100000}]});});
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await page.getByLabel('Fuente de precios').selectOption('live');await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible({timeout:20000});const before=[...counts.entries()];await page.getByRole('button',{name:'Diseño',exact:true}).click();const materials=page.locator('.materials-pane');const helium=materials.getByRole('row').filter({hasText:'Helium Isotopes'});await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();const ice=materials.locator('table').filter({hasText:'Helium Isotopes'});const iceToggle=ice.locator('button.price-reference-toggle');const other=materials.locator('table').filter({hasText:'Robotics'});const profit=page.locator('.design-workspace .hero .big');const profitBefore=await profit.innerText();const subtotal=materials.locator('.summary-cost').filter({hasText:'Costo de lo Que Falta'}).locator('.value');const costBefore=await subtotal.getAttribute('title');expect(costBefore).toMatch(/^\d+\.\d{2}$/);await iceToggle.click();await expect(iceToggle).toHaveAttribute('data-reference','jita-sell');await expect(helium.getByRole('button',{name:'175.00',exact:true})).toBeVisible();await expect(other.locator('button.price-reference-toggle')).toHaveAttribute('data-reference','jita-buy');await expect(subtotal).not.toHaveAttribute('title',costBefore!);if(profitBefore==='—')await expect(profit).toHaveText('—');else await expect(profit).not.toHaveText(profitBefore);await iceToggle.focus();await iceToggle.press('Enter');await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();await expect(subtotal).toHaveAttribute('title',costBefore!);await expect(profit).toHaveText(profitBefore);expect([...counts.entries()]).toEqual(before);await setPlanReference(page,'materials:ice','jita-sell','Materiales');await expect(helium.getByRole('button',{name:'175.00',exact:true})).toBeVisible();await expect(materials.locator('table').filter({hasText:'Robotics'}).locator('.price-reference-label[data-reference="jita-buy"]')).toBeVisible();await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();const plans=page.locator('.blueprint-pane');await expect(plans.locator('.price-reference-label[data-reference="jita-buy"]').first()).toBeVisible();await expect(plans.locator('.blueprint-plan tbody tr').first().getByRole('button',{name:'100.00',exact:true})).toBeVisible();await setPlanReference(page,'blueprints:manufacturing','jita-sell','Planos y Fórmulas');await expect(plans.locator('.blueprint-plan tbody tr').first().getByRole('button',{name:'175.00',exact:true})).toBeVisible();await page.getByRole('button',{name:'Materiales',exact:true}).click();await expect(helium.getByRole('button',{name:'175.00',exact:true})).toBeVisible();await expect(materials.locator('table').filter({hasText:'Robotics'}).locator('.price-reference-label[data-reference="jita-buy"]')).toBeVisible();const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('eim.development.workspace.v1')!));expect(persisted.settings.buyReference??'jita-buy').toBe('jita-buy');expect(persisted.draft.tableReferences).toEqual({'materials:ice':'jita-sell','blueprints:manufacturing':'jita-sell'});const individual=helium.locator('.item-reference-toggle');await expect(individual).toHaveAttribute('data-reference','jita-sell');await individual.click();await expect(individual).toHaveAttribute('data-reference','jita-buy');await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();await expect(ice.locator('.price-reference-label[data-reference="jita-sell"]')).toBeVisible();await expect(ice.getByRole('row').filter({hasText:'Liquid Ozone'}).getByRole('button',{name:'175.00',exact:true})).toBeVisible();await helium.getByRole('button',{name:'100.00',exact:true}).press('F2');const manual=helium.getByRole('textbox',{name:'Precio manual'});await manual.fill('17420.00');await manual.press('Enter');await expect(helium.getByRole('button',{name:'17,420.00',exact:true})).toBeVisible();const oldViewport=page.viewportSize()!;for(const width of [1920,1440,1024,390]){await page.setViewportSize({width,height:960});const geometry=await helium.locator('.material-price-control').evaluate(el=>{const p=el.querySelector('.price>.value')!.getBoundingClientRect(),r=el.querySelector('.item-reference-control')!.getBoundingClientRect(),cell=el.closest('td')!.getBoundingClientRect();return {center:Math.abs((p.top+p.bottom-r.top-r.bottom)/2),gap:r.left-p.right,overflow:r.right-cell.right};});expect(geometry.center).toBeLessThanOrEqual(2);expect(geometry.gap).toBeGreaterThanOrEqual(-1);expect(geometry.overflow).toBeLessThanOrEqual(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}await page.setViewportSize(oldViewport);await helium.locator('.row-actions .action-reset').click();await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();await page.reload();await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();await expect(individual).toHaveAttribute('aria-pressed','true');await expect(ice.getByRole('row').filter({hasText:'Liquid Ozone'}).locator('.item-reference-toggle')).toHaveAttribute('data-reference','jita-sell');await helium.getByRole('button',{name:'Restaurar referencia de columna de Helium Isotopes',exact:true}).click();await expect(helium.getByRole('button',{name:'175.00',exact:true})).toBeVisible();await expect(individual).toHaveAttribute('aria-pressed','false');await setPlanReference(page,'material:16274','jita-buy','Materiales');await expect(helium.getByRole('button',{name:'100.00',exact:true})).toBeVisible();await setPlanReference(page,'material:16274','','Materiales');await expect(helium.getByRole('button',{name:'175.00',exact:true})).toBeVisible();expect([...counts.entries()]).toEqual(before);await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await page.getByRole('button',{name:'Consultar Precios',exact:true}).click();await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('button',{name:'Resultados',exact:true}).click();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible();await page.waitForTimeout(2200);expect([...counts.entries()]).toEqual(before);
 await page.reload();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await expect(page.getByText('Cotizaciones recibidas',{exact:true})).toBeVisible();expect([...counts.entries()]).toEqual(before);
});

test('shipping has its own column and never appears in inventory status',async({page})=>{await seedDemo(page);await page.goto('/app.html');const row=page.locator('.materials-pane tbody tr').filter({hasText:'Helium Isotopes'});await expect(row.locator('td').nth(2).getByRole('checkbox')).toHaveCount(0);await expect(row.locator('.shipping-cell').getByRole('checkbox',{name:'Enviar Helium Isotopes'})).toBeVisible();await expect(page.locator('.materials-pane th.shipping-cell').first()).toHaveText('¿Envío?');await row.getByRole('checkbox').check();await expect(row.getByRole('checkbox')).toBeChecked();for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}const product=page.getByRole('textbox',{name:'Buscar Producto'});await product.fill('Rifter');await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();await page.getByLabel('Runs',{exact:true}).fill('12500');await page.getByLabel('Runs',{exact:true}).blur();const quantities=page.locator('.materials-pane tbody tr td:nth-child(2)>.value');await expect(quantities.first()).toBeVisible();for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});const measured=await quantities.evaluateAll(els=>els.map(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=Array.from(range.getClientRects()).filter(r=>r.width>0);return {text:el.textContent,lines:rects.length, fits:el.getBoundingClientRect().right<=el.parentElement!.getBoundingClientRect().right+1};}));expect(measured.some(v=>(v.text??'').length>=9)).toBeTruthy();for(const v of measured){expect(v.lines,v.text??'').toBe(1);expect(v.fits,v.text??'').toBeTruthy();}expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}});

test('activity settings persist independent of product changes and keep apply actions right aligned',async({page})=>{await page.route('https://esi.evetech.net/universe/ids/**',r=>{const names=r.request().postDataJSON() as string[];return r.fulfill({json:{systems:names.map(name=>({name,id:name==='HY-RWO'?30001159:name==='Fixture Reaction'?30000144:30000142}))},headers:{'access-control-allow-origin':'*'}});});await page.route('https://esi.evetech.net/universe/systems/**',r=>{const id=Number(new URL(r.request().url()).pathname.split('/').filter(Boolean).at(-1));return r.fulfill({json:{name:id===30001159?'HY-RWO':id===30000144?'Fixture Reaction':'Jita',security_status:id===30001159?-0.5:0.9},headers:{'access-control-allow-origin':'*'}});});await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();await page.getByText('Ajustes avanzados',{exact:true}).click();await page.getByLabel('Sistema Solar').fill('Jita');await page.getByLabel('Sistema Solar').press('Enter');await expect(page.locator('.system-lookup button')).toBeEnabled();await page.getByLabel('Impuesto estructura (%)').fill('1');await page.getByRole('button',{name:'Aplicar perfil'}).click();await page.locator('.facility-tabs').getByRole('button',{name:'Reacciones',exact:true}).click();await page.getByText('Ajustes avanzados',{exact:true}).click();await page.getByLabel('Sistema Solar').fill('Fixture Reaction');await page.getByLabel('Sistema Solar').press('Enter');await expect(page.locator('.system-lookup button')).toBeEnabled();await page.getByLabel('Impuesto estructura (%)').fill('2');await page.getByRole('button',{name:'Aplicar perfil'}).click();await page.locator('.facility-tabs').getByRole('button',{name:'Reprocesado',exact:true}).click();await page.getByLabel('Impuesto de Reprocesado (%)',{exact:true}).fill('1.5');await page.getByLabel('Impuesto de Reprocesado (%)',{exact:true}).blur();await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Rifter');await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();await page.reload();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();await page.getByText('Ajustes avanzados',{exact:true}).click();await expect(page.getByLabel('Sistema Solar')).toHaveValue('Jita');const alignment=await page.locator('.industry-profile details .facility-actions').evaluate(el=>{const b=el.querySelector('button')!;return Math.abs(el.getBoundingClientRect().right-b.getBoundingClientRect().right);});expect(alignment).toBeLessThanOrEqual(1);await page.locator('.facility-tabs').getByRole('button',{name:'Reacciones',exact:true}).click();await page.getByText('Ajustes avanzados',{exact:true}).click();await expect(page.getByLabel('Sistema Solar')).toHaveValue('Fixture Reaction');await page.locator('.facility-tabs').getByRole('button',{name:'Reprocesado',exact:true}).click();await expect(page.getByLabel('Impuesto de Reprocesado (%)',{exact:true})).toHaveValue('1.5');});

test('new plan clears the current product and persists blank state without deleting saved projects',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Nombre del Plan').fill('Keep this plan');await page.getByRole('button',{name:'Guardar Plan',exact:true}).click();await page.getByRole('button',{name:'Nuevo Plan',exact:true}).click();await expect(page.locator('.empty-plan')).toBeVisible();await expect(page.locator('.hero')).toHaveCount(0);await expect(page.getByRole('textbox',{name:'Buscar Producto'})).toHaveValue('');await page.reload();await expect(page.locator('.empty-plan')).toBeVisible();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'General',exact:true}).click();await page.locator('.settings-subnav').getByRole('button',{name:'Apariencia',exact:true}).click();await page.getByRole('button',{name:'Planes',exact:true}).click();await expect(page.getByText('Keep this plan',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Helium Fuel Block');await page.locator('.product-option').filter({hasText:'Helium Fuel Block'}).first().click();await expect(page.locator('.hero')).toBeVisible();await expect(page.getByLabel('Nombre del Plan')).toHaveValue('');});

test('activity tabs follow the full selected chain and present optional reaction formulas',async({page})=>{await seedDemo(page);await page.goto('/app.html');const tabs=page.locator('.requirement-tabs');await expect(tabs.getByRole('button',{name:'Reacciones',exact:true})).toHaveCount(0);const product=page.getByRole('textbox',{name:'Buscar Producto'});await product.fill('Auto-Integrity Preservation Seal');await page.locator('.product-option').filter({hasText:'Auto-Integrity Preservation Seal'}).first().click();await tabs.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();const plans=page.locator('.blueprint-pane');await expect(plans.locator('.blueprint-plan')).toContainText('Auto-Integrity Preservation Seal Blueprint');const optional=plans.locator('.blueprint-plan');await expect(optional.getByText('Fórmulas',{exact:true})).toBeVisible();await expect(optional.getByText('Avanzadas',{exact:true})).toBeVisible();await expect(optional.getByText('Básicas',{exact:true})).toBeVisible();const basic=optional.locator('tbody[data-tier="basic"]');const advanced=optional.locator('tbody[data-tier="advanced"]');await expect(basic.locator('th').nth(1)).toHaveText('Te Falta');await expect(advanced.locator('th').nth(1)).toHaveText('Te Falta');await basic.getByRole('button',{name:'Quitar Carbon Fiber Reaction Formula',exact:true}).hover();await basic.getByRole('button',{name:'Quitar Carbon Fiber Reaction Formula',exact:true}).click();await expect(basic.getByRole('button',{name:'Carbon Fiber Reaction Formula',exact:true})).toHaveCount(0);await basic.getByRole('button',{name:'Restablecer Lista · Básicas',exact:true}).click();await expect(basic.getByRole('button',{name:'Carbon Fiber Reaction Formula',exact:true})).toBeVisible();for(const formula of ['Reinforced Carbon Fiber Reaction Formula','Carbon Fiber Reaction Formula','Oxy-Organic Solvents Reaction Formula','Thermosetting Polymer Reaction Formula'])await expect(optional.getByRole('button',{name:formula,exact:true})).toBeVisible();for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);if(width>=1024){const nav=await tabs.evaluate(el=>{const buttons=[...el.querySelectorAll(':scope > button')].map(b=>b.getBoundingClientRect());const actions=el.querySelector('.requirement-global-actions')!.getBoundingClientRect();return {ys:buttons.map(b=>b.top),heights:buttons.map(b=>b.height),widths:buttons.map(b=>b.width),lastRight:buttons.at(-1)!.right,actionsLeft:actions.left,actionsRight:actions.right,actionsY:actions.top+actions.height/2,tabY:buttons[0].top+buttons[0].height/2,right:el.getBoundingClientRect().right};});expect(Math.max(...nav.ys)-Math.min(...nav.ys)).toBeLessThanOrEqual(1);expect(Math.max(...nav.heights)-Math.min(...nav.heights)).toBeLessThanOrEqual(1);expect(Math.max(...nav.widths)-Math.min(...nav.widths)).toBeLessThanOrEqual(1);expect(nav.actionsLeft).toBeGreaterThanOrEqual(nav.lastRight);expect(nav.actionsRight).toBeLessThanOrEqual(nav.right);expect(Math.abs(nav.actionsY-nav.tabY)).toBeLessThanOrEqual(1);}await tabs.screenshot({path:'visual-review/requirement-navigation-'+width+'.png',animations:'disabled'});await plans.screenshot({path:'visual-review/blueprint-full-chain-'+width+'.png',animations:'disabled'});}await tabs.getByRole('button',{name:'Reacciones',exact:true}).click();const chain=page.locator('.reaction-plan');await expect(chain.getByText('Plan de Reacciones',{exact:true})).toBeVisible();await expect(chain.getByText('Básicas',{exact:true})).toBeVisible();await expect(page.locator('.reaction-optimizer')).toBeVisible();await expect(page.locator('.route-pane .courier-group')).toHaveCount(0);await expect(page.locator('.full-chain-materials')).toHaveCount(0);await tabs.getByRole('button',{name:'Materiales',exact:true}).click();await expect(page.locator('.materials-pane')).toContainText('Material Lunar');await tabs.getByRole('button',{name:'Reacciones',exact:true}).click();await chain.getByRole('button',{name:'Ingredientes de Reinforced Carbon Fiber',exact:true}).click();await chain.getByRole('button',{name:'Ingredientes de Carbon Fiber',exact:true}).click();await expect(chain.locator('.reaction-inputs')).toHaveCount(2);await expect(chain.locator('tbody[data-tier="advanced"] .reaction-inputs table')).toBeVisible();await expect(chain.locator('tbody[data-tier="basic"] .reaction-inputs table')).toBeVisible();const outer=chain.locator('.material-block > .table-wrap > table');const beforeWidth=await outer.evaluate(el=>el.getBoundingClientRect().width);const ingredient=chain.locator('.reaction-ingredient-table tbody tr').first();const bg=await ingredient.locator('td').first().evaluate(el=>getComputedStyle(el).backgroundColor);await ingredient.hover();expect(await ingredient.locator('td').first().evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(bg);expect(await outer.evaluate(el=>el.getBoundingClientRect().width)).toBe(beforeWidth);for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);await page.locator('.requirements').screenshot({path:'visual-review/reaction-chain-'+width+'.png',animations:'disabled'});}await product.fill('Rifter');await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();await expect(tabs.getByRole('button',{name:'Reacciones',exact:true})).toHaveCount(0);await expect(tabs.getByRole('button',{name:'Invención',exact:true})).toHaveCount(0);});

test('notification bell counts unread conditions and clears the badge when opened or resolved',async({page})=>{await seedDemo(page);await page.goto('/app.html');const bell=page.locator('.data-status');const badge=bell.locator('.notification-count');await expect(bell.getByRole('button',{name:'Notificaciones',exact:true}).or(bell.locator('summary'))).toBeVisible();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.getByLabel('Simular inventario confirmado').uncheck();await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(badge).toBeVisible();await bell.locator('summary').click();await expect(bell.locator('.data-status-panel')).toBeVisible();await expect(badge).toHaveCount(0);await expect(bell.locator('.data-status-entry')).not.toHaveCount(0);await bell.locator('summary').click();await expect(badge).toHaveCount(0);await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();await expect(badge).toHaveCount(0);await page.locator('.language-toggle').getByRole('button',{name:'ES',exact:true}).click();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.getByLabel('Simular inventario confirmado').check();await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(bell.locator('summary')).toBeVisible();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.getByLabel('Simular inventario confirmado').uncheck();await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(badge).toBeVisible();await bell.locator('summary').click();await bell.locator('.data-status-entry').first().getByRole('button',{name:'Ver',exact:true}).click();await expect(badge).toHaveCount(0);await expect(bell).not.toHaveAttribute('open','');});

test('notifications close outside and Escape, clear active occurrences and keep financial guards',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');
 const bell=page.locator('.data-status'),badge=bell.locator('.notification-count'),summary=bell.locator('summary'),panel=bell.locator('.data-status-panel');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.getByLabel('Simular inventario confirmado').uncheck();await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(badge).toBeVisible();await summary.click();await expect(panel).toBeVisible();await expect(badge).toHaveCount(0);
 await expect(panel.getByText('Faltan datos para calcular la rentabilidad.',{exact:true})).toBeVisible();await expect(panel.locator('.calculation-detail')).toBeVisible();await expect(panel.locator('.calculation-detail')).toContainText('inventario');
 await page.getByLabel('ME',{exact:true}).click();await expect(panel).toBeHidden();
 await summary.click();await expect(panel).toBeVisible();await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(summary).toBeFocused();
 await summary.click();await panel.getByRole('button',{name:'Limpiar',exact:true}).click();await expect(panel.getByText('No hay notificaciones',{exact:true})).toBeVisible();await expect(badge).toHaveCount(0);await expect(panel.locator('.data-status-entry')).toHaveCount(0);
 await summary.click();await summary.click();await expect(panel.locator('.data-status-entry')).toHaveCount(0);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await expect(page.getByLabel('Simular inventario confirmado')).not.toBeChecked();
});

test('FAQ is bilingual and links to the correct settings and design',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Preguntas',exact:true}).click();await expect(page.locator('.faq-entry')).toHaveCount(15);await page.locator('.faq-entry').first().getByRole('button',{name:'Personajes',exact:true}).click();await expect(page.locator('#settings-account')).toBeVisible();await page.getByRole('button',{name:'Preguntas',exact:true}).click();await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();await expect(page.getByRole('heading',{name:'Frequently Asked Questions',exact:true})).toBeVisible();await page.locator('.faq-entry').first().getByRole('button',{name:'Characters',exact:true}).click();await expect(page.locator('#settings-account')).toBeVisible();});

 test('global recalculation preserves plan settings and keeps settings navigation in one row',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Runs',{exact:true}).fill('2000');await page.getByRole('button',{name:'Consultar Plan',exact:true}).click();await expect(page.getByLabel('Runs',{exact:true})).toHaveValue('2,000');await page.getByRole('button',{name:'Ajustes',exact:true}).click();const tops=await page.locator('.settings-nav button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().top));expect(Math.max(...tops)-Math.min(...tops)).toBeLessThanOrEqual(1);});

test('new browser starts clean, no sample product, inventory or prices',async({page})=>{await page.goto('/app.html');await expect(page.locator('.empty-plan')).toBeVisible();await expect(page.locator('.production img[data-item-icon],.hero,.requirements')).toHaveCount(0);const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('eim.development.workspace.v1')!));expect(state.draft.blank).toBe(true);expect(state.draft.runs).toBe(1);expect(state.settings.marketMode).toBe('live');expect(state.settings.inventoryConfirmed).toBe(false);expect(state.settings.prices).toEqual({});expect(state.plans).toEqual([]);await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(page.getByText('Todavía no hay un plan seleccionado',{exact:true})).toBeVisible();await expect(page.locator('.dashboard-product-context,.dashboard-profit')).toHaveCount(0);await page.getByRole('button',{name:'Crear Plan',exact:true}).click();await page.getByRole('button',{name:'Abrir personajes',exact:true}).click();await expect(page.locator('#settings-account')).toBeVisible();await page.reload();await expect(page.locator('.empty-plan')).toBeVisible();});

test('production waves are independent, capped, inline editable and symmetric',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');await page.getByLabel('Runs',{exact:true}).fill('12500');await expect(page.getByLabel('Runs',{exact:true})).toHaveValue('12,500');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Plan de Producción',exact:true}).click();
 await expect(page.locator('#settings-production')).toBeHidden();await expect(page.locator('#settings-planner')).toBeVisible();await expect(page.locator('.workspace-nav button')).toHaveCount(3);await expect(page.locator('.workspace-nav').getByRole('button',{name:'Plan de Producción',exact:true})).toHaveCount(0);
 const p=page.locator('#settings-planner .wave-planner');await expect(p.getByLabel('Runs Objetivo',{exact:true})).toHaveValue('12,500');await expect(p.getByLabel('Runs por Job',{exact:true})).toHaveValue('200');await expect(p.locator('.wave-pilot')).toHaveCount(0);
 for(let i=0;i<4;i++)await p.getByRole('button',{name:'+ Personaje',exact:true}).click();
 await p.getByLabel('Tandas',{exact:true}).fill('2');await p.getByLabel('Tandas',{exact:true}).press('Tab');
 await p.locator('.wave-card').first().getByRole('button',{name:'Capacidad de Personaje 2',exact:true}).dblclick();await p.getByRole('textbox',{name:'Capacidad de Personaje 2',exact:true}).fill('11');await p.getByRole('textbox',{name:'Capacidad de Personaje 2',exact:true}).press('Enter');
 const slot=(w:number,id:number,n:number)=>p.getByRole('button',{name:'Tanda '+w+', Personaje '+id+', job '+n,exact:true});
 for(const w of [1,2])for(const id of [1,2,3]){const b=slot(w,id,id===2?11:10);await b.click();await expect(b).toHaveText('200');}
 await slot(1,4,1).click();await expect(slot(1,4,1)).toHaveText('100');await expect(p.locator('.wave-progress-count')).toHaveText('500,000 / 500,000');await expect(p.locator('.wave-metrics strong').nth(1)).toHaveText('63');
 await slot(1,4,1).dblclick();const field=p.getByRole('textbox',{name:'Tanda 1, Personaje 4, job 1',exact:true});await field.fill('50');await field.press('Enter');await expect(slot(1,4,1)).toHaveText('50');await expect(p.locator('.wave-progress-count')).toHaveText('498,000 / 500,000');
 await slot(2,4,1).click();await expect(slot(2,4,1)).toHaveText('50');await expect(slot(1,4,1)).toHaveText('50');await expect(p.locator('.wave-progress-count')).toHaveText('500,000 / 500,000');
 await slot(2,4,1).dblclick();await p.getByRole('textbox',{name:'Tanda 2, Personaje 4, job 1',exact:true}).fill('25');await p.getByRole('textbox',{name:'Tanda 2, Personaje 4, job 1',exact:true}).press('Escape');await expect(slot(2,4,1)).toHaveText('50');
 await slot(2,1,1).click();await expect(slot(2,1,1)).toHaveText('–');await expect(slot(1,1,1)).toHaveText('200');
 for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});await p.scrollIntoViewIfNeeded();const g=await p.evaluate(el=>{const head=el.querySelector('.wave-head')!,row=el.querySelector('.wave-pilot')!;return {gap:getComputedStyle(row).gap,head:head.querySelector('.action-remove')!.getBoundingClientRect().right,row:row.querySelector('.action-remove')!.getBoundingClientRect().right,bar:el.querySelector('progress')!.getBoundingClientRect().height,overflow:document.documentElement.scrollWidth-innerWidth};});expect(g.gap).toBe('6px');expect(Math.abs(g.head-g.row)).toBeLessThanOrEqual(1);expect(g.bar).toBe(8);expect(g.overflow).toBeLessThanOrEqual(1);await p.screenshot({path:'visual-review/production-waves-'+width+'.png',animations:'disabled'});}
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(page.getByLabel('Runs',{exact:true})).toHaveValue('12,500');await expect(page.locator('#settings-planner .wave-planner')).toHaveCount(0);await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Plan de Producción',exact:true}).click();await expect(slot(1,4,1)).toHaveText('50');await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();await expect(page.locator('#settings-production')).toBeVisible();await expect(p).toHaveCount(0);await page.locator('.settings-nav').getByRole('button',{name:'Plan de Producción',exact:true}).click();await expect(slot(1,4,1)).toHaveText('50');
});


test('fresh onboarding offers manual and connected paths with a text-only language switch',async({page})=>{
 await page.goto('/app.html');const welcome=page.locator('.welcome-plan');await expect(welcome).toBeVisible();await expect(welcome.getByRole('heading',{name:'Bienvenido a EVE Industry Manager'})).toBeVisible();await expect(welcome.getByRole('button',{name:'Entrar con EVE',exact:true})).toBeEnabled();await expect(page.getByRole('textbox',{name:'Buscar Producto'})).toBeVisible();
 for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);const geometry=await page.locator('.top').evaluate(el=>{const cl=el.querySelector('.clocks')!,profile=el.querySelector('.profile-link')!,lang=el.querySelector('.language-toggle button[aria-pressed=true]')!,bell=el.querySelector('.data-status')!;return {clockFont:getComputedStyle(cl).fontSize,profileFont:getComputedStyle(profile).fontSize,langFont:getComputedStyle(lang).fontSize,langBackground:getComputedStyle(lang).backgroundColor,langColor:getComputedStyle(lang).color,bellRight:bell.getBoundingClientRect().right,langLeft:lang.getBoundingClientRect().left}});expect(geometry.clockFont).toBe(geometry.profileFont);expect(geometry.langFont).toBe(geometry.profileFont);expect(geometry.langBackground).toBe('rgba(0, 0, 0, 0)');if(width>=1024)expect(geometry.langLeft).toBeGreaterThanOrEqual(geometry.bellRight);}
 await page.locator('.language-toggle').getByRole('button',{name:'EN',exact:true}).click();await expect(welcome.getByRole('heading',{name:'Welcome to EVE Industry Manager'})).toBeVisible();await expect(page.locator('.profile-link')).toHaveText('Sign In');await page.locator('.language-toggle').getByRole('button',{name:'ES',exact:true}).click();await welcome.getByRole('button',{name:'Abrir Ajustes',exact:true}).click();await expect(page.locator('#settings-stock')).toBeVisible();await page.locator('.brand-home').click();await expect(welcome).toBeVisible();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Rifter');await page.locator('.product-option').filter({hasText:'Rifter'}).first().click();await expect(welcome).toHaveCount(0);await expect(page.locator('.production-heading')).toBeVisible();
});


test('button press feedback and normal estimates do not flood the bell',async({page})=>{await seedDemo(page);await page.goto('/app.html');const nav=page.locator('.workspace-nav').getByRole('button',{name:'Planetary',exact:true});await nav.hover();await page.mouse.down();await expect(nav).toHaveCSS('filter','brightness(0.82)');await page.mouse.up();await expect(nav).toHaveAttribute('aria-current','page');await page.locator('.data-status summary').click();await expect(page.locator('.data-status-panel')).not.toContainText('Perfil industrial estimado');await expect(page.locator('.data-status-panel')).not.toContainText('Estimación por tandas');await expect(page.locator('.data-status-panel')).not.toContainText('Plazo con copias previstas');});


test('sale markup has one-percent steps, updates target and keeps break-even fixed on reload',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Resultados',exact:true}).click();const panel=page.locator('.margin-review');await expect(panel.locator('.sale-markup')).toBeHidden();await panel.locator('.sale-adjustments>summary').click();const slider=panel.getByRole('slider',{name:'Ajuste de Venta'});await expect(slider).toHaveValue('0');await expect(slider).toHaveAttribute('step','1');const eq=panel.locator('.sale-break-even');const original=await eq.getAttribute('title');expect(original).toMatch(/\d+\.\d{2} ISK$/);const btn=panel.getByRole('button',{name:'Usar Break-even',exact:true});await btn.click();const target=panel.locator('.margin-review-metrics>div').nth(1).locator('strong');const base=await target.innerText();await slider.focus();await slider.press('ArrowRight');await expect(slider).toHaveValue('1');await expect(target).not.toHaveText(base);await expect(eq).toHaveAttribute('title',original!);await slider.press('End');await expect(slider).toHaveValue('100');await expect(panel.locator('.sale-markup-value')).toHaveText('+100%');await expect(btn).toHaveAttribute('aria-pressed','true');await page.reload();await page.getByRole('button',{name:'Resultados',exact:true}).click();await expect(panel.locator('.sale-markup')).toBeHidden();await panel.locator('.sale-adjustments>summary').click();await expect(slider).toHaveValue('100');await expect(eq).toHaveAttribute('title',original!);await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await panel.getByRole('button',{name:'Restablecer ajuste de venta'}).click();await expect(slider).toHaveValue('0');await expect(target).toHaveText(base);});


test('PI cards align without explanatory paragraphs and retain forecast controls',async({page})=>{await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Industria Planetaria',exact:true}).click();const pane=page.locator('.pi-pane');await expect(pane.locator('.pi-metric-card')).toBeVisible();await expect(pane.locator('.pi-optimizer > p')).toHaveCount(0);await expect(pane.locator('.requirement-summary > p')).toHaveCount(0);const left=await pane.locator('.pi-metric-card').boundingBox(),right=await pane.locator('.requirement-summary').boundingBox();if(left&&right&&right.x>left.x)expect(Math.abs(left.y-right.y)).toBeLessThanOrEqual(1);await pane.getByRole('button',{name:'Maximizar Ahorro',exact:true}).click();await expect(pane.locator('.pi-purchases')).toBeVisible();await expect(pane.locator('.pi-optimizer > p')).toHaveCount(0);});


test('blueprint and each formula tier retain independent market references',async({page})=>{
 await page.route('https://esi.evetech.net/markets/**/orders/**',async r=>{const id=Number(new URL(r.request().url()).searchParams.get('type_id'));return r.fulfill({headers:{'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+300000).toUTCString(),'access-control-allow-origin':'*','access-control-expose-headers':'x-pages,last-modified,expires'},json:[{order_id:id,type_id:id,location_id:60003760,price:100,is_buy_order:true,volume_remain:100000},{order_id:id+1000000,type_id:id,location_id:60003760,price:175,is_buy_order:false,volume_remain:100000}]});});
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Finanzas',exact:true}).click();await page.getByLabel('Fuente de precios').selectOption('live');await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Auto-Integrity Preservation Seal');await page.locator('.product-option').filter({hasText:'Auto-Integrity Preservation Seal'}).first().click();await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();const pane=page.locator('.blueprint-pane');const adv=pane.locator('tbody[data-tier=advanced]'),basic=pane.locator('tbody[data-tier=basic]'),bp=pane.locator('.material-block').filter({has:page.getByRole('heading',{name:'Planos',exact:true})});
 await expect(adv.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible({timeout:30000});await expect(basic.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible({timeout:30000});await expect(bp.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible({timeout:30000});
 await adv.locator('button.price-reference-toggle').click();await expect(adv.getByRole('button',{name:'175.00',exact:true}).first()).toBeVisible();await expect(basic.locator('button.price-reference-toggle')).toHaveAttribute('data-reference','jita-buy');await expect(bp.locator('button.price-reference-toggle')).toHaveAttribute('data-reference','jita-buy');await expect(basic.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible();await expect(bp.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible();
 await setPlanReference(page,'blueprints:basic','jita-sell','Planos y Fórmulas');await expect(basic.getByRole('button',{name:'175.00',exact:true}).first()).toBeVisible();await expect(bp.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible();await setPlanReference(page,'blueprints:advanced','jita-buy','Planos y Fórmulas');await expect(adv.getByRole('button',{name:'100.00',exact:true}).first()).toBeVisible();await expect(basic.getByRole('button',{name:'175.00',exact:true}).first()).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();await expect(basic.locator('.price-reference-label[data-reference="jita-sell"]')).toBeVisible();await expect(adv.locator('.price-reference-label[data-reference="jita-buy"]')).toBeVisible();await expect(bp.locator('.price-reference-label[data-reference="jita-buy"]')).toBeVisible();
});


test('station navigation has one activity-scoped search and identical station control styling',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();const nav=page.locator('.facility-navigation'),search=nav.getByRole('button',{name:'Buscar Estaciones',exact:true}),lookup=page.locator('.station-lookup');
 const style=()=>page.getByLabel('Estación',{exact:true}).evaluate(el=>{const s=getComputedStyle(el);return [s.borderTopWidth,s.borderTopColor,s.borderRadius,s.backgroundColor,s.height];});const baseline=await style();
 for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});const rects=await nav.locator('.facility-tabs>button, .station-search-button').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,center:r.y+r.height/2,width:r.width};}));expect(rects).toHaveLength(4);for(const r of rects)expect(Math.abs(r.center-rects[0].center)).toBeLessThanOrEqual(1);expect(Math.abs(rects[0].width-rects[1].width)).toBeLessThanOrEqual(1);expect(Math.abs(rects[1].width-rects[2].width)).toBeLessThanOrEqual(1);expect(rects[3].x).toBeGreaterThan(rects[2].right);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}
 await search.click();await lookup.getByLabel('Nombre o ID de estación').fill('Manufacturing fixture');await lookup.getByRole('button',{name:'Aplicar Manualmente'}).click();await expect(page.getByText('Ajustes avanzados',{exact:true})).toBeVisible();await expect(page.locator('.industry-profile details')).toHaveAttribute('open','');
 await nav.getByRole('button',{name:'Reacciones',exact:true}).click();await expect(page.locator('.industry-profile details')).not.toHaveAttribute('open','');expect(await style()).toEqual(baseline);await search.click();await expect(lookup.getByLabel('Nombre o ID de estación')).toHaveValue('');await lookup.getByLabel('Nombre o ID de estación').fill('Reaction fixture');
 await nav.getByRole('button',{name:'Reprocesado',exact:true}).click();expect(await style()).toEqual(baseline);await search.click();await expect(lookup.getByLabel('Nombre o ID de estación')).toHaveValue('');await lookup.getByRole('button',{name:'Aplicar Manualmente'}).click();await expect(page.getByLabel('Impuesto de Reprocesado (%)')).toBeFocused();
 await nav.getByRole('button',{name:'Fabricación',exact:true}).click();await search.click();await expect(lookup.getByLabel('Nombre o ID de estación')).toHaveValue('Manufacturing fixture');await nav.getByRole('button',{name:'Reacciones',exact:true}).click();await search.click();await expect(lookup.getByLabel('Nombre o ID de estación')).toHaveValue('Reaction fixture');
});

test('financial cards reconcile exact sale lot, economic and cash results without double charging installation',async({page})=>{
 await seedDemo(page);await page.goto('/app.html');
 const design=page.locator('.design-workspace .hero .big');const size=await design.evaluate(e=>getComputedStyle(e).fontSize);
 await page.getByRole('button',{name:'Resultados',exact:true}).click();
 const hero=page.locator('.dashboard-profit'),pair=hero.locator('.big'),kpis=hero.locator('.profit-kpis>div'),product=page.locator('.margin-review-metrics>div');
 const cents=async(loc:import('@playwright/test').Locator)=>{const raw=await loc.locator('.value').first().getAttribute('title');expect(raw).toMatch(/^-?\d+\.\d{2}$/);const neg=raw!.startsWith('-');const [a,b]=raw!.replace('-','').split('.');return (neg?-1n:1n)*(BigInt(a)*100n+BigInt(b));};
 expect(await pair.first().evaluate(e=>getComputedStyle(e).fontSize)).toBe(size);
 const check=async()=>{const cost=await cents(kpis.nth(0)),cash=await cents(kpis.nth(1)),net=await cents(kpis.nth(2)),installation=await cents(kpis.nth(3));expect(await cents(pair.nth(0))).toBe(net-cost);expect(await cents(pair.nth(1))).toBe(net-cash);expect(installation>=0n).toBe(true);const units=BigInt((await product.nth(0).locator('.value').getAttribute('title'))!);expect(await cents(product.nth(2))).toBe(units*await cents(product.nth(1)));};
 await check();
 await expect(page.locator('.sale-adjustments')).not.toHaveAttribute('open','');await expect(hero.locator('.cash-pending-label,.profit-kpis>div:nth-child(-n+3) .kpi-breakdown')).toHaveCount(0);await expect(hero.locator('.installation-detail')).not.toHaveAttribute('open','');await expect(page.locator('.sale-header-actions .sale-markup-value')).toBeVisible();await expect(page.locator('.sale-adjustment-values,.sale-context,.sale-markup-heading')).toHaveCount(0);await expect(page.locator('.accounting-ledger')).not.toHaveAttribute('open','');await expect(page.locator('.dashboard-price-panel,.courier-breakdown')).toHaveCount(0);
 await page.locator('.sale-adjustments>summary').click();await page.getByRole('button',{name:'Usar Break-even',exact:true}).click();const slider=page.getByRole('slider',{name:'Ajuste de Venta'});await slider.focus();await slider.press('End');await check();
 for(const width of [1440,1024,390]){await page.setViewportSize({width,height:960});const bounds=await kpis.evaluateAll(els=>els.map(e=>e.getBoundingClientRect().top));if(width>680)expect(Math.max(...bounds)-Math.min(...bounds)).toBeLessThanOrEqual(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);}
});
