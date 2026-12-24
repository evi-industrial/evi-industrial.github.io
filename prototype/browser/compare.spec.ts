import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
for(const renderer of ['vanilla','react']) {
  test(renderer+' real browser parity and measurement',async({page})=>{
    const errors:string[]=[]; page.on('pageerror',e=>errors.push(String(e)));
    const start=Date.now();
    await page.goto('/modern.html?renderer='+renderer);
    const helium=page.getByRole('row').filter({hasText:'Helium Isotopes'});
    await expect(helium).toBeVisible();
    const startupMs=Date.now()-start;
    await helium.getByRole('button',{name:'Helium Isotopes',exact:true}).click();
    await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('Helium Isotopes');
    await helium.getByRole('button',{name:'21,000',exact:true}).click();
    await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('21000');
    await helium.getByRole('button',{name:'120.00',exact:true}).click();
    await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('120.00');
    await page.getByRole('button',{name:'Copy List'}).click();
    const list=await page.evaluate(()=>navigator.clipboard.readText());
    expect(list).toContain('Helium Isotopes 21000'); expect(list).not.toContain('Liquid Ozone');
    await helium.getByRole('button',{name:'120.00',exact:true}).dblclick();
    const field=page.getByRole('textbox',{name:'Precio manual'});
    await expect(field).toBeFocused();
    const before=await page.getByTestId('cash').innerText();
    await field.fill('-1');await field.press('Enter');await expect(field).toBeFocused();
    await field.fill('0');await field.press('Enter');
    await expect(helium.getByText('manual',{exact:true})).toBeVisible();
    await expect(page.getByTestId('cash')).not.toHaveText(before);
    await page.reload();await expect(helium.getByRole('button',{name:'0.00',exact:true})).toBeVisible();
    await helium.getByRole('button',{name:'Restaurar'}).click();
    await expect(helium.getByRole('button',{name:'120.00',exact:true})).toBeVisible();
    const timings:number[]=[];
    for(let i=0;i<10;i++){const t=Date.now();await page.locator('#runs').fill(String(201+i));await expect(page.getByRole('button',{name:((201+i)*40).toLocaleString('en-US'),exact:true})).toBeVisible();timings.push(Date.now()-t);}
    const assets=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname).filter(s=>s.endsWith('.js')));
    const gzipBytes=[...new Set(assets)].reduce((n,p)=>n+gzipSync(readFileSync('dist'+p)).length,0);
    console.log(JSON.stringify({renderer,startupMs,medianInteractionMs:timings.sort((a,b)=>a-b)[5],gzipJSBytes:gzipBytes,assets}));
    expect(errors).toEqual([]);
  });
}
