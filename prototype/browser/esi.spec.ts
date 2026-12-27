import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
for(const alternate of [false,true]) test('isolated mocked '+(alternate?'alternate-path':'production-origin')+' SSO, encrypted vault, station and reload',async({page})=>{
 test.setTimeout(90000);
 const origin='https://evi-industrial.github.io',client='8ff2506aaea3482e98728345619f56d2';
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const jwk={...publicKey.export({format:'jwk'}),kid:'fixture-key',alg:'RS256'};
 const payload={iss:'https://login.eveonline.com/',aud:[client,'EVE Online'],sub:'CHARACTER:EVE:12345',name:'Fixture Pilot',scp:['esi-assets.read_assets.v1','esi-universe.read_structures.v1','esi-skills.read_skills.v1','esi-characters.read_blueprints.v1','esi-planets.manage_planets.v1','esi-industry.read_character_jobs.v1','esi-location.read_location.v1','esi-location.read_ship_type.v1','esi-wallet.read_character_wallet.v1','esi-clones.read_implants.v1'],exp:Math.floor(Date.now()/1000)+3600};
 const base=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const signed=base({alg:'RS256',kid:'fixture-key'})+'.'+base(payload);
 const token=signed+'.'+sign('RSA-SHA256',Buffer.from(signed),privateKey).toString('base64url');
 const cors={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS','access-control-expose-headers':'x-pages,last-modified,expires'};
 let tokenCalls=0,assetCalls=0,failInventory=false;const trace:string[]=[];
 await page.route('**/*',r=>r.abort());
 page.on('request',r=>{const u=new URL(r.url());if(u.hostname==='login.eveonline.com'||u.hostname==='evi-industrial.github.io')trace.push(r.method()+' '+u.hostname+u.pathname);});
 page.on('pageerror',e=>trace.push('pageerror: '+e.name));
 // Every request to the official origin is fulfilled from the local build.
 // No real site, character or credential is accessed.
 await page.route(origin+'/**',async r=>{
  const requestURL=new URL(r.request().url()),path=requestURL.pathname;
  if(alternate&&path==='/'&&(requestURL.searchParams.has('code')||requestURL.searchParams.has('error'))){return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="referrer" content="no-referrer"><script>'+readFileSync('public/oauth-bridge.js','utf8')+'</script><div>Legacy callback fallback</div>'});}
  const resolvedPath=alternate&&path.startsWith('/next/')?path.slice(5):path;
  if(resolvedPath!=='/'&&resolvedPath!=='/catalog-current.json'&&!/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|woff2?|txt)$/.test(resolvedPath)){await r.abort();return;}
  const file=resolve('dist',resolvedPath==='/'?'app.html':resolvedPath.slice(1));
  const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff'};
  await r.fulfill({status:200,contentType:types[extname(file)]??'application/octet-stream',body:readFileSync(file)});
 });
 await page.route('https://images.evetech.net/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
 await page.route('https://login.eveonline.com/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname.includes('.well-known'))return r.fulfill({headers:cors,json:{authorization_endpoint:'https://login.eveonline.com/v2/oauth/authorize',token_endpoint:'https://login.eveonline.com/v2/oauth/token',jwks_uri:'https://login.eveonline.com/jwks'}});
  if(u.pathname.endsWith('/authorize')){expect(u.searchParams.get('code_challenge_method')).toBe('S256');expect(new Set(u.searchParams.get('scope')?.split(' '))).toEqual(new Set(payload.scp));expect(u.searchParams.get('redirect_uri')).toBe(origin+'/');const target=origin+'/?code=fixture-code&state='+encodeURIComponent(u.searchParams.get('state')!);return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta name="referrer" content="no-referrer"><script>location.replace('+JSON.stringify(target)+')</script>'});}
  if(u.pathname.endsWith('/token')){tokenCalls++;const body=new URLSearchParams(r.request().postData()??'');expect(body.get('code_verifier')).toMatch(/^[A-Za-z0-9_-]{43}$/);expect(body.has('client_secret')).toBe(false);return r.fulfill({headers:cors,json:{access_token:token,refresh_token:'fixture-refresh-only'}});}
  if(u.pathname==='/jwks')return r.fulfill({headers:cors,json:{keys:[jwk]}});
  return r.abort();
 });
 await page.route('https://esi.evetech.net/**',async r=>{
  const u=new URL(r.request().url());
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  if(u.pathname==='/characters/12345/')return r.fulfill({headers:cors,json:{corporation_id:12,alliance_id:34}});
  if(u.pathname==='/corporations/12/')return r.fulfill({headers:cors,json:{name:'Fixture Corp'}});
  if(u.pathname==='/alliances/34/')return r.fulfill({headers:cors,json:{name:'Fixture Alliance'}});
  if(u.pathname==='/characters/12345/location/')return r.fulfill({headers:cors,json:{solar_system_id:30000142,station_id:60003760}});
  if(u.pathname==='/universe/systems/30000142/')return r.fulfill({headers:cors,json:{name:'Jita',security_status:0.9}});
  if(u.pathname==='/characters/12345/ship/')return r.fulfill({headers:cors,json:{ship_type_id:670}});
  if(u.pathname==='/universe/types/670/')return r.fulfill({headers:{...cors,expires:new Date(Date.now()+3600000).toUTCString()},json:{name:'Capsule'}});
  if(u.pathname==='/characters/12345/wallet/')return r.fulfill({headers:cors,json:12345.67});
  if(u.pathname==='/characters/12345/implants/')return r.fulfill({headers:cors,json:[10212]});
  if(u.pathname.endsWith('/assets/')){assetCalls++;expect(r.request().headers()['authorization']).toBe('Bearer '+token);if(failInventory)return r.fulfill({status:503,headers:cors,body:''});return r.fulfill({headers:{...cors,'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+120000).toUTCString()},json:[{item_id:100,location_id:60003760,location_type:'station',location_flag:'Hangar',type_id:16274,quantity:70000,is_singleton:false}]});}
  if(u.pathname.endsWith('/blueprints/'))return r.fulfill({headers:{...cors,'x-pages':'1','last-modified':new Date(Date.now()-1000).toUTCString(),expires:new Date(Date.now()+120000).toUTCString()},json:[{item_id:101,type_id:4315,location_id:60003760,location_flag:'Hangar',quantity:-2,runs:200,material_efficiency:10,time_efficiency:20}]});
  if(u.pathname.endsWith('/industry/jobs/')){expect(u.searchParams.get('include_completed')).toBe('false');return r.fulfill({headers:{...cors,expires:new Date(Date.now()+120000).toUTCString()},json:[]});}
  if(u.pathname==='/characters/12345/planets/123/'){const observationTime=Date.now();return r.fulfill({headers:{...cors,expires:new Date(Date.now()+120000).toUTCString()},json:{pins:[{pin_id:123,type_id:2848,contents:[{type_id:34,amount:100}],install_time:new Date(observationTime-86460000).toISOString(),expiry_time:new Date(observationTime-60000).toISOString(),extractor_details:{product_type_id:34,heads:[{}],cycle_time:900,qty_per_cycle:100}},{pin_id:124,type_id:2544,contents:[{type_id:34,amount:100}]},{pin_id:125,type_id:2524,contents:[]}]}});}
  if(u.pathname==='/universe/planets/123/')return r.fulfill({headers:cors,json:{name:'Fixture Planet I'}});
  if(u.pathname.endsWith('/planets/'))return r.fulfill({headers:{...cors,expires:new Date(Date.now()+120000).toUTCString()},json:[{planet_id:123,solar_system_id:30000142,num_pins:20,upgrade_level:5,planet_type:'barren'}]});
  if(u.pathname.endsWith('/skills/'))return r.fulfill({headers:{...cors,expires:new Date(Date.now()+120000).toUTCString()},json:{skills:[{skill_id:2495,active_skill_level:4},{skill_id:3380,active_skill_level:5}]}});
  if(u.pathname==='/universe/stations/60003760/')return r.fulfill({headers:cors,json:{name:'Jita fixture station',system_id:30000142}});
  return r.abort();
 });
 await page.goto(origin+(alternate?'/next/':'/'));await expect(page.locator('.empty-plan')).toBeVisible();await expect(page.locator('.hero')).toHaveCount(0);await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByRole('button',{name:'Entrar con EVE',exact:true}).click();
 try{await expect.poll(()=>tokenCalls,{timeout:15000}).toBe(1);}catch(e){console.log('Mock OAuth request paths:',trace,'UI:',(await page.locator('body').innerText()).slice(0,1000));throw e;}
 await expect(page).toHaveURL(origin+(alternate?'/next/':'/'));
 await expect(page.getByRole('button',{name:'Ajustes',exact:true})).toHaveAttribute('aria-current','page');
 await expect(page.locator('#settings-account')).toBeVisible();
 await expect(page.locator('.character-summary')).toContainText('Fixture Pilot');await expect(page.locator('.character-card')).toHaveCount(1);await expect(page.locator('.character-card')).not.toHaveAttribute('open','');await expect(page.locator('.character-expanded')).toBeHidden();await page.locator('.character-summary').click();await expect(page.locator('.character-expanded')).toBeVisible();await expect(page.locator('.character-card')).toContainText('12,345.67 ISK');await expect(page.locator('.character-card')).toContainText('Jita');await expect(page.locator('.character-card')).toContainText('En Estación');await expect(page.locator('.character-card img[alt="Fixture Corp"]')).toBeVisible();await expect(page.locator('.character-card img[alt="Fixture Alliance"]')).toBeVisible();await expect(page.locator('.implant-icons img[data-item-icon="10212"]')).toBeVisible();await expect(page.locator('.character-ship')).toContainText('Capsule');await expect(page.locator('.character-balance')).toContainText('12,345.67 ISK');await expect(page.locator('.character-data')).not.toContainText('Advanced Industry');await expect(page.getByRole('button',{name:'Usar Inventario',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Modo Invitado',exact:true})).toHaveCount(0);
 const originalViewport=page.viewportSize()!;
 for(const width of [1440,1024,390]){
  await page.setViewportSize({width,height:960});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  const geometry=await page.locator('.character-balance').evaluate(el=>{const a=el.querySelector('small')!.getBoundingClientRect(),b=el.querySelector('strong')!.getBoundingClientRect();return {gap:b.left-a.right,top:Math.abs(a.top-b.top)};});
  expect(geometry.gap).toBeLessThanOrEqual(8);expect(geometry.top).toBeLessThanOrEqual(8);
  await page.locator('.character-workspace').screenshot({path:'visual-review/characters-connected-'+(alternate?'next':'root')+'-'+width+'.png',animations:'disabled'});
 }
 await page.setViewportSize(originalViewport);
 await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await expect(page.getByText('Inventario confirmado',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Estación de inventario',{exact:true})).toHaveValue('60003760');await expect(page.getByLabel('Estación de inventario',{exact:true}).locator('option:checked')).toHaveText('Jita fixture station');await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();await expect(page.getByLabel('Estación',{exact:true})).toHaveValue('60003760');await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();
 await expect(page.locator('.character-summary-colonies')).toContainText('1 / 5');await expect(page.locator('.character-pi-count')).toContainText('1 / 5');await page.locator('.brand-home').click();await page.locator('.header-account .profile-link').click();await expect(page.getByRole('heading',{name:'Personajes',exact:true})).toBeVisible();
 await expect(page.locator('.selected-character')).toContainText('Fixture Pilot');
 await expect(page.getByLabel('Fixture Pilot Planetas a utilizar',{exact:true})).toHaveValue('5');
 const planetControl=page.getByLabel('Fixture Pilot Planetas a utilizar',{exact:true});await planetControl.selectOption('0');await expect(planetControl).toHaveValue('0');await page.locator('.settings-nav').getByRole('button',{name:'Planetaria y Hielo',exact:true}).click();await expect(page.getByText('Total disponible: 0',{exact:true})).toBeVisible();await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();await planetControl.selectOption('3');await page.locator('.settings-nav').getByRole('button',{name:'Planetaria y Hielo',exact:true}).click();await expect(page.getByText('Total disponible: 3',{exact:true})).toBeVisible();await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();await expect(planetControl).toHaveValue('3');
 await expect(page.locator('.character-summary-colonies')).toContainText('1 / 5');
 await page.locator('.character-summary').click();const directPlanet=page.locator('.colony-chips').getByRole('button',{name:'Abrir planeta Estéril 1'});await directPlanet.click();await expect(page.locator('.pi-monitor h2')).toHaveText('Fixture Planet I');await expect(page.locator('.monitor-pin').first()).toContainText('Vencido');await page.getByRole('button',{name:'Volver',exact:true}).click();await expect(directPlanet).toBeFocused();await page.getByRole('button',{name:'Monitor Planetario',exact:true}).click();await expect(page.locator('.monitor-overview')).toContainText('1 programas vencidos');await expect(page.locator('.monitor-overview')).toContainText('1 / 5');await expect(page.locator('.monitor-overview>div').nth(1)).toContainText('4');await page.getByRole('button',{name:/Fixture Planet I/}).click();await expect(page.locator('.monitor-pin').first()).toContainText('Vencido');await expect(page.locator('.monitor-pin').first()).toContainText('Cantidad base por ciclo');await expect(page.locator('.monitor-forecast')).toContainText('Extracción Estimada');await expect(page.locator('.monitor-forecast-chart')).toBeVisible();await expect(page.locator('.monitor-forecast-caption')).toContainText('96/96');await expect(page.locator('.monitor-storage').first()).toContainText('10,000');await expect(page.locator('.monitor-storage').first()).toContainText('9,999');await expect(page.locator('.monitor-resources')).toContainText('25,415');await page.getByRole('button',{name:'Volver',exact:true}).click();await expect(page.getByRole('button',{name:/Fixture Planet I/})).toBeFocused();await page.getByRole('button',{name:'Volver',exact:true}).click();
 await page.locator('.settings-nav').getByRole('button',{name:'Estaciones',exact:true}).click();
 await expect(page.getByText('Datos automáticos parciales',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await page.getByRole('textbox',{name:'Buscar Producto'}).fill('Helium Fuel Block');await page.locator('.product-option').filter({hasText:'Helium Fuel Block'}).first().click();await page.getByLabel('Runs',{exact:true}).fill('200');await page.getByLabel('ME',{exact:true}).fill('10');await page.getByLabel('TE',{exact:true}).fill('20');await expect(page.locator('.market-stale')).toHaveCount(0);await expect(page.locator('.profit-heading')).not.toContainText('Estimación de estructura');const dataStatus=page.locator('.data-status>summary');await expect(dataStatus).toBeVisible();await dataStatus.click();await expect(page.locator('.data-status-panel')).toContainText('Perfil industrial estimado');await page.locator('.data-status-entry').filter({hasText:'Perfil industrial estimado'}).getByRole('button',{name:'Ver',exact:true}).click();await expect(page.locator('#settings-production')).toBeVisible();
 await expect(page.getByLabel('Estación',{exact:true})).toHaveValue('60003760');await expect(page.getByLabel('Estructura',{exact:true})).toHaveValue('NPC');await expect(page.getByLabel('Tipo de espacio',{exact:true})).toHaveValue('high');await page.getByText('Ajustes avanzados',{exact:true}).click();await expect(page.getByLabel('Industry (0–5)',{exact:true})).toHaveValue('5');await page.getByText('Ajustes avanzados',{exact:true}).click();await page.getByLabel('Tipo de cuenta',{exact:true}).selectOption('omega');await page.getByRole('button',{name:'Aplicar estación',exact:true}).click();await expect(page.getByText('Manual aplicado',{exact:true})).toBeVisible();
 await expect(page.locator('.owned-blueprints')).toHaveCount(0);await page.locator('.settings-nav').getByRole('button',{name:'Plan de Producción',exact:true}).click();const planner=page.locator('.wave-planner');await expect(planner).toBeVisible();await expect(planner.getByLabel('Runs Objetivo',{exact:true})).toHaveValue('200');await expect(planner.locator('.wave-name').first()).toHaveText('Fixture Pilot');await expect(planner.locator('.wave-slot')).toHaveCount(1);await expect(planner.locator('.wave-slot').first()).toHaveText('200');const waveTime=await planner.locator('.wave-metrics strong').nth(2).innerText();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();await expect(page.locator('.production .output')).toContainText(waveTime);
 await page.getByRole('button',{name:'Planos y Fórmulas',exact:true}).click();
 const bp=page.locator('.blueprint-plan');await expect(bp.getByRole('button',{name:'BPC',exact:true})).toHaveCount(0);
 // A complete matching owned BPC allocation satisfies this draft without buying an original.
 await expect(bp.locator('[data-field="remaining"]').getByRole('button',{name:'0',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Materiales',exact:true}).click();
 const row=page.getByRole('row').filter({hasText:'Helium Isotopes'});
 expect(Number((await row.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(11000);
 expect(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}))).not.toContain('fixture-refresh-only');
 expect(await page.evaluate(()=>sessionStorage.getItem('eim.next.callback.v1'))).toBeNull();
 expect(await page.evaluate(()=>sessionStorage.getItem('eim.next.flow.v1'))).toBeNull();
 const stored=await page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('eim-account-vault-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const result=await new Promise<{key:boolean;encrypted:boolean}>((resolve,reject)=>{const tx=db.transaction('private','readonly'),store=tx.objectStore('private'),k=store.get('key'),a=store.get('accounts');tx.oncomplete=()=>resolve({key:k.result instanceof CryptoKey&&!k.result.extractable,encrypted:a.result?.data instanceof ArrayBuffer});tx.onerror=()=>reject(tx.error);});db.close();return result;});
 expect(stored).toEqual({key:true,encrypted:true});
 await expect.poll(()=>page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('eim-account-vault-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const count=await new Promise<number>((resolve,reject)=>{const tx=db.transaction('private','readonly'),r=tx.objectStore('private').count(IDBKeyRange.bound('esi-cache-v1:','esi-cache-v1:\uffff'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);});db.close();return count;})).toBeGreaterThanOrEqual(5);
 const beforeReload=assetCalls,warmStart=Date.now();await page.reload();await expect(page.locator('.notice')).toHaveCount(0);
 await expect.poll(async()=>Number((await row.locator('td').nth(1).innerText()).replace(/[^0-9]/g,''))).toBe(11000);
 expect(tokenCalls).toBe(1);expect(assetCalls).toBe(beforeReload);console.log('PERF authenticated warm inventory fixture '+(Date.now()-warmStart)+'ms; asset requests after reload: '+(assetCalls-beforeReload));
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();failInventory=true;const cachedAssetCalls=assetCalls;await page.locator('.header-account').getByRole('button',{name:'Actualizar Datos',exact:true}).click();await expect(page.locator('.setup-grid')).toContainText('Confirmado');expect(assetCalls).toBe(cachedAssetCalls);await expect(page.locator('.character-summary-colonies')).toContainText('1 / 5');await page.locator('.character-summary').click();await expect(page.locator('.character-industry-metrics>div').nth(1)).toContainText('1');await expect(page.getByRole('button',{name:'Modo Invitado',exact:true})).toHaveCount(0);await page.locator('.settings-nav').getByRole('button',{name:'Inventario',exact:true}).click();await page.getByRole('button',{name:'Inventario Manual',exact:true}).click();
 await page.getByRole('button',{name:'Diseño',exact:true}).click();
 await expect(row.locator('td').nth(1)).toHaveText('—');expect(await page.evaluate(()=>{const w=JSON.parse(localStorage.getItem('eim.development.workspace.v1')!);return [w.settings.stationId,w.settings.inventoryConfirmed];})).toEqual(['demo-empty',false]);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('.settings-nav').getByRole('button',{name:'Personajes',exact:true}).click();await page.getByRole('button',{name:'Actualizar Permisos',exact:true}).click();await expect.poll(()=>tokenCalls,{timeout:15000}).toBe(2);await expect(page.getByRole('button',{name:'Ajustes',exact:true})).toHaveAttribute('aria-current','page');await expect(page.locator('#settings-account')).toBeVisible();await page.getByRole('button',{name:'Actualizar Permisos',exact:true}).click();await expect.poll(()=>tokenCalls,{timeout:15000}).toBe(3);await expect(page.getByRole('button',{name:'Ajustes',exact:true})).toHaveAttribute('aria-current','page');await expect(page.locator('#settings-account')).toBeVisible();
});
test('development callback mismatch disables login rather than redirecting to production',async({page})=>{
 await page.goto('/app.html');await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await expect(page.getByRole('button',{name:'Entrar con EVE',exact:true})).toBeDisabled();
 await expect(page.getByText('El inicio de sesión no está disponible en esta dirección.',{exact:false})).toBeVisible();
});
