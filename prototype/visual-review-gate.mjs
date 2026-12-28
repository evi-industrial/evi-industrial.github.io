import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import os from 'node:os';
const ids=Array.from({length:15},(_,i)=>'V'+String(i+1).padStart(2,'0'));
const widths=[1440,1024,390], locales=['ES','EN'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const validSha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const requireValue=(ok,msg)=>{if(!ok)throw Error(msg);};
function screenshots(dir){
 const out=[];const walk=(at)=>{for(const e of fs.readdirSync(at,{withFileTypes:true})){const p=path.join(at,e.name);if(e.isDirectory())walk(p);else if(e.isFile()&&e.name.endsWith('.png')){const b=fs.readFileSync(p);requireValue(b.length>24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Invalid PNG '+p);out.push({path:path.relative(dir,p).split(path.sep).join('/'),sha256:sha(b),width:b.readUInt32BE(16),height:b.readUInt32BE(20)});}}};walk(dir);return out.sort((a,b)=>a.path.localeCompare(b.path));
}
function generate(dir,candidate,run,attempt){
 requireValue(validSha(candidate)&&/^\d+$/.test(run)&&/^\d+$/.test(attempt),'Missing candidate/run identity');
 const files=screenshots(dir);requireValue(files.length>0,'No rendered screenshots');
 const manifest={version:1,candidate,run,attempt,files};
 const raw=JSON.stringify(manifest,null,2)+'\n';fs.writeFileSync(path.join(dir,'evidence-manifest.json'),raw);
 const receipt={version:1,candidate,run,attempt,manifestSha256:sha(raw),base:'',reviewer:'',reviewerKind:'',reviewedAt:'',reviewScope:'',screens:[],coverage:[],criteria:Object.fromEntries(ids.map(id=>[id,{status:'UNVERIFIED',evidence:[],notes:''}]))};
 fs.writeFileSync(path.join(dir,'review-template.json'),JSON.stringify(receipt,null,2)+'\n');
}
function verify(dir,receiptPath,candidate,run,attempt){
 const receipt=read(receiptPath),raw=fs.readFileSync(path.join(dir,'evidence-manifest.json')),m=JSON.parse(raw);
 requireValue(validSha(candidate)&&validSha(receipt.base),'Invalid candidate/base SHA');
 requireValue([m,receipt].every(x=>x.version===1&&x.candidate===candidate&&x.run===run&&x.attempt===attempt),'Wrong candidate/run/attempt');
 requireValue(receipt.manifestSha256===sha(raw),'Evidence manifest hash mismatch');
 assert.deepEqual(m.files,screenshots(dir),'Screenshot bytes/paths changed');
 requireValue(typeof receipt.reviewer==='string'&&receipt.reviewer.trim().length>=2&&['human','internal-render-reviewer','independent-render-reviewer'].includes(receipt.reviewerKind)&&Number.isFinite(Date.parse(receipt.reviewedAt)),'Missing reviewer attestation');
 requireValue(typeof receipt.reviewScope==='string'&&receipt.reviewScope.trim().length>=10,'Missing review scope');
 const files=new Map(m.files.map(x=>[x.path,x]));
 requireValue(Array.isArray(receipt.screens)&&receipt.screens.length>0&&receipt.screens.every(s=>typeof s==='string'&&s.trim()),'Missing affected screens');
 requireValue(new Set(receipt.screens).size===receipt.screens.length,'Duplicate screen scope');
 requireValue(Array.isArray(receipt.coverage)&&receipt.coverage.length===receipt.screens.length*widths.length*locales.length,'Missing or extra coverage');
 const opened=new Set();
 for(const s of receipt.screens)for(const width of widths)for(const locale of locales){
  const rows=receipt.coverage.filter(x=>x.screen===s&&x.viewport===width&&x.locale===locale);
  requireValue(rows.length===1,'Missing/duplicate coverage '+s+' '+width+' '+locale);
  const row=rows[0];requireValue(typeof row.notes==='string'&&row.notes.trim().length>=10&&Array.isArray(row.screenshots)&&row.screenshots.length>0,'Missing inspection notes/screenshots');
  for(const ref of row.screenshots){const file=files.get(ref.path);requireValue(file&&file.sha256===ref.sha256,'Invalid screenshot reference');const tokens=path.basename(ref.path).split(/[._-]/);requireValue(tokens.includes(String(width))&&tokens.includes(locale),'Screenshot viewport/locale filename mismatch');opened.add(ref.path);}
 }
 requireValue(Object.keys(receipt.criteria??{}).sort().join(',')===ids.join(','),'Missing/extra criteria');
 for(const id of ids){const c=receipt.criteria[id];requireValue(c.status==='PASS',id+' '+c.status);requireValue(typeof c.notes==='string'&&c.notes.trim().length>=10&&Array.isArray(c.evidence)&&c.evidence.length>0,id+' missing evidence');for(const e of c.evidence)requireValue(typeof e==='string'&&(opened.has(e)||e==='CI:'+run+':'+attempt),id+' invalid evidence reference');if(id!=='V13')requireValue(c.evidence.some(e=>opened.has(e)),id+' requires rendered evidence');}
 console.log('PASS receipt structure and exact screenshot evidence; visual judgments are reviewer attestations, not automated aesthetic proof.');
}
function selfTest(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eim-review-')),candidate='a'.repeat(40),run='123',attempt='1',receiptPath=path.join(dir,'receipt.json');
 try{
  for(const w of widths)for(const l of locales){const b=Buffer.alloc(25);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(w,16);b.writeUInt32BE(900,20);fs.writeFileSync(path.join(dir,'design-'+l+'-'+w+'.png'),b);}
  generate(dir,candidate,run,attempt);const r=read(path.join(dir,'review-template.json')),m=read(path.join(dir,'evidence-manifest.json'));r.base='b'.repeat(40);r.reviewer='Synthetic test reviewer';r.reviewerKind='human';r.reviewedAt='2026-12-28T00:00:00Z';r.reviewScope='Synthetic validator test only';r.screens=['Design'];r.coverage=widths.flatMap(w=>locales.map(l=>{const f=m.files.find(x=>x.path==='design-'+l+'-'+w+'.png');return {screen:'Design',viewport:w,locale:l,screenshots:[{path:f.path,sha256:f.sha256}],notes:'Synthetic test notes'};}));
  const save=()=>fs.writeFileSync(receiptPath,JSON.stringify(r));save();assert.throws(()=>verify(dir,receiptPath,candidate,run,attempt),/UNVERIFIED/);
  for(const id of ids)r.criteria[id]={status:'PASS',evidence:[m.files[0].path],notes:'Synthetic positive test only'};save();verify(dir,receiptPath,candidate,run,attempt);
  r.criteria.V04.status='FAIL';save();assert.throws(()=>verify(dir,receiptPath,candidate,run,attempt),/V04 FAIL/);r.criteria.V04.status='PASS';const row=r.coverage.pop();save();assert.throws(()=>verify(dir,receiptPath,candidate,run,attempt),/coverage/);r.coverage.push(row);const wrongLocale=r.coverage[0].screenshots;r.coverage[0].screenshots=r.coverage[1].screenshots;save();assert.throws(()=>verify(dir,receiptPath,candidate,run,attempt),/viewport\/locale/);r.coverage[0].screenshots=wrongLocale;save();assert.throws(()=>verify(dir,receiptPath,candidate,'124',attempt),/Wrong candidate/);fs.appendFileSync(path.join(dir,m.files[0].path),'tamper');assert.throws(()=>verify(dir,receiptPath,candidate,run,attempt),/Screenshot bytes/);
  console.log('PASS validator rejects UNVERIFIED, FAIL, incomplete coverage, wrong run and altered screenshot');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
const [mode,...args]=process.argv.slice(2);
if(mode==='generate')generate(...args);else if(mode==='verify')verify(...args);else if(mode==='self-test')selfTest();else throw Error('Expected generate, verify or self-test');
