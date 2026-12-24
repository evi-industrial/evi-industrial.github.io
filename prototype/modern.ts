// Modern React entry; native mode never imports React. Both reuse compare.ts.
import legacyHTML from './compare.html?raw';
const css = legacyHTML.match(/<style>([\s\S]*?)<\/style>/)?.[1];
if (!css) throw new Error('Shared comparison styles missing');
const style = document.createElement('style'); style.textContent = css; document.head.append(style);
async function start() {
  if (new URLSearchParams(location.search).get('renderer') === 'react') {
    const [React, {createRoot}, {flushSync}] = await Promise.all([import('react'),import('react-dom/client'),import('react-dom')]);
    const root = createRoot(document.getElementById('app')!);
    // Same view and state adapter as the legacy spike. Flush only for matching
    // immediate DOM/focus semantics in this comparison, not production design.
    Object.assign(globalThis,{React,ReactDOM:{render(node: import('react').ReactNode){flushSync(()=>root.render(node));}}});
  }
  await import('./compare.ts');
}
void start().catch(error=>{document.getElementById('app')!.textContent='Prototype startup failed'; console.error(error);});
