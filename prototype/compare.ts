import {requirements, allocate, shoppingCopy, projectLedger, saleLedger} from './engine.ts';
import {helium} from './helium.ts';
import {copyGesture, exactISK, parseISK, resolvePrice} from './interactions.ts';
import type {Overrides} from './interactions.ts';
declare const React: any, ReactDOM: any;
const root = document.getElementById('app')!;
const mode = new URLSearchParams(location.search).get('renderer') === 'react' ? 'react' : 'vanilla';
const storageKey = 'eim.prototype.manual.v1';
let manual: Overrides = {};
try { const saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); for (const m of helium.materials) if (typeof saved[m.id] === 'string') { parseISK(saved[m.id]); manual[m.id] = saved[m.id]; } } catch { manual = {}; }
let runs = 200;
const auto: Overrides = Object.fromEntries(helium.materials.map(m => [m.id, '100.00']));
const settings: Overrides = {16274:'120.00'};
const inventory = {status:'confirmed' as const,stationId:'A',quantities:{16274:60000,16273:63000}};
let editing: number | null = null, messageTimer: ReturnType<typeof setTimeout>;
const toast = document.getElementById('toast')!;
function notify(msg: string) { toast.textContent = msg; clearTimeout(messageTimer); messageTimer = setTimeout(()=>toast.textContent='',1800); }
async function copy(value: string) { try { await navigator.clipboard.writeText(value); notify('Copiado'); } catch { notify('No se pudo copiar'); } }
function save() { try { localStorage.setItem(storageKey,JSON.stringify(manual)); } catch { notify('No se pudo guardar localmente'); } }
const gestures = new Map<string,ReturnType<typeof copyGesture>>();
function gesture(key: string, value: string, edit?: () => void) { if (!gestures.has(key)) gestures.set(key,copyGesture(()=>{void copy(value)},edit)); return gestures.get(key)!; }
function model() {
  const rows = allocate(requirements(helium,runs,10),inventory,'A');
  const priceRows=rows.map(r=>({...r,price:resolvePrice(r.id,manual,settings,auto)}));
  const prices = Object.fromEntries(priceRows.filter(r=>r.price.value!==null).map(r=>[r.id,r.price.value!]));
  const net=saleLedger(BigInt(runs)*40n*100000n,'private-contract',337,150,1000000n).net;
  return {rows:priceRows,ledger:projectLedger(rows,prices,500000n,net),shopping:shoppingCopy(rows)!};
}
function edit(id: number) { editing=id; render(); document.getElementById('edit-price')?.focus(); }
function commit(raw: string) { if(editing===null)return; try { parseISK(raw); manual[editing]=raw.trim(); save(); editing=null; render(); notify('Precio manual guardado'); } catch { notify('Precio inválido'); document.getElementById('edit-price')?.focus(); } }
function revert(id:number) { delete manual[id]; save(); editing=null; render(); notify('Precio automático restaurado'); }
function cancel() {editing=null;render();}
function propsFor(key:string,value:string,editable?:()=>void) { const g=gesture(key,value,editable); return {type:'button',className:'copy-value',title:editable?'Clic: copiar · Doble clic o F2: editar':'Clic para copiar',onClick:(e:MouseEvent)=>g.click(e.detail),onDoubleClick:()=>g.doubleClick(),onKeyDown:(e:KeyboardEvent)=>{if(g.key(e.key))e.preventDefault();}}; }
function v(tag:string,props:Record<string,any>={},...children:any[]): HTMLElement {const el=document.createElement(tag);for(const [k,x] of Object.entries(props)){if(k.startsWith('on'))el.addEventListener(k.slice(2).toLowerCase().replace('doubleclick','dblclick'),x);else if(k==='className')el.className=x;else if(k==='value'||k==='defaultValue')(el as HTMLInputElement).value=x;else if(x!==false&&x!=null)el.setAttribute(k,String(x));}for(const c of children.flat(Infinity))if(c!=null)el.append(c instanceof Node?c:document.createTextNode(String(c)));return el;}
const reactH = (...args:any[])=>React.createElement(...args);
function view(h:any) {const m=model();const number=(n:number)=>n.toLocaleString('en-US');const fmt=(n:bigint)=>exactISK(n);const field=(key:string,display:string,value:string,editFn?:()=>void)=>h('button',propsFor(key,value,editFn),display);
  const summary=h('section',{className:'hero'},h('div',{},h('small',{},'Ganancia estimada'),h('strong',{'data-testid':'profit'},field('profit',m.ledger?fmt(m.ledger.economicProfit):'—',m.ledger?fmt(m.ledger.economicProfit):''))),h('div',{},h('small',{},'Inversión pendiente'),h('strong',{'data-testid':'cash'},field('cash',m.ledger?fmt(m.ledger.cashNeeded):'—',m.ledger?fmt(m.ledger.cashNeeded):''))));
  return h('main',{},h('header',{},h('h1',{},'EVE Industry Manager'),h('small',{},'Prototipo · datos simulados · '+mode)),h('section',{className:'controls'},h('div',{},h('small',{},'¿Qué quieres fabricar?'),h('h2',{},field('product','Helium Fuel Block','Helium Fuel Block'))),h('label',{},'Runs ',h('input',{id:'runs',type:'number',min:1,max:100000,value:runs,onInput:(e:Event)=>{const n=Number((e.target as HTMLInputElement).value);if(Number.isSafeInteger(n)&&n>0&&n<=100000){runs=n;render();document.getElementById('runs')?.focus();}}})),h('div',{},h('small',{},'Unidades'),field('output',number(runs*40),String(runs*40)))),summary,h('section',{},h('div',{className:'heading'},h('h2',{},'Materiales'),h('button',{id:'copy-list',onClick:()=>void copy(m.shopping)},'Copy List')),h('table',{},h('thead',{},h('tr',{},...['Material','To Buy','Precio unitario','Origen'].map(s=>h('th',{key:s},s)))),h('tbody',{},...m.rows.map(r=>h('tr',{key:r.id},h('td',{},field('name'+r.id,r.name,r.name)),h('td',{},field('qty'+r.id,number(r.remaining!),String(r.remaining))),h('td',{},editing===r.id?h('form',{onSubmit:(e:Event)=>{e.preventDefault();commit((document.getElementById('edit-price') as HTMLInputElement).value);}},h('input',{id:'edit-price',defaultValue:r.price.value===null?'':fmt(r.price.value),'aria-label':'Precio manual',onKeyDown:(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();cancel();}}}),h('button',{type:'submit'},'Guardar')):field('price'+r.id,r.price.value===null?'—':fmt(r.price.value),r.price.value===null?'':fmt(r.price.value),()=>edit(r.id))),h('td',{},h('span',{className:r.price.source==='manual'?'manual':''},r.price.source),r.price.source==='manual'?h('button',{className:'reset',onClick:()=>revert(r.id),title:'Restaurar precio de Settings o automático'},'Restaurar'):null)))))));
}
function render() {for(const g of gestures.values())g.cancel();gestures.clear();if(mode==='react')ReactDOM.render(view(reactH),root);else root.replaceChildren(view(v));}
render();
