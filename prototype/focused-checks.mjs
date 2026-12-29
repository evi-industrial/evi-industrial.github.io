import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const out='focused-evidence';
fs.mkdirSync(out,{recursive:true});
const request=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
assert(typeof request.reason==='string'&&request.reason.trim().length>=10,'Record why these checks were selected');
assert(Array.isArray(request.browser)&&Array.isArray(request.engine),'Explicit browser/engine arrays required');
assert(request.browser.length+request.engine.length>0,'No tests selected');
const permittedEngine=new Set(pkg.scripts['test:engine'].split(' && ').map(s=>s.match(/^node --experimental-strip-types ([\w./-]+\.test\.ts)$/)?.[1]).filter(Boolean));
const summary={commit:process.env.GITHUB_SHA??null,run:process.env.GITHUB_RUN_ID??null,attempt:process.env.GITHUB_RUN_ATTEMPT??null,reason:request.reason,browser:[],engine:[]};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
save();
const seen=new Set();
function run(command,args,file){
 const p=spawnSync(command,args,{encoding:'utf8',maxBuffer:64*1024*1024,env:process.env});
 fs.writeFileSync(path.join(out,file),p.stdout??'');
 fs.writeFileSync(path.join(out,file+'.stderr'),p.stderr??'');
 if(p.stderr)process.stderr.write(p.stderr);
 if(p.error)throw p.error;
 return p;
}
const playwright=path.join(process.cwd(),'node_modules','@playwright','test','cli.js');
function specs(report){
 const result=[];
 const walk=s=>{for(const spec of s.specs??[])result.push(spec);for(const child of s.suites??[])walk(child);};
 for(const s of report.suites??[])walk(s);
 return result;
}
for(const [i,group] of request.browser.entries()){
 assert(typeof group.file==='string'&&/^browser\/[\w/-]+\.spec\.ts$/.test(group.file)&&fs.existsSync(group.file),'Unknown browser spec file');
 assert(Array.isArray(group.titles)&&group.titles.length>0&&group.titles.every(x=>typeof x==='string'&&x.trim().length>0),'Exact test titles required');
 for(const title of group.titles){const key=group.file+'::'+title;assert(!seen.has(key),'Duplicate selected test '+key);seen.add(key);}
 const escaped=group.titles.map(t=>t.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&'));
 const args=['test',group.file,'--grep','(?:'+escaped.join('|')+')$','--reporter=json'];
 const list=run(process.execPath,[playwright,...args,'--list'],'browser-'+i+'-list.json');
 assert.equal(list.status,0,'Test discovery failed');
 const found=specs(JSON.parse(list.stdout));
 assert.deepEqual(found.map(s=>s.title).sort(),[...group.titles].sort(),'Discovery differs from exact requested titles');
 assert(found.every(s=>s.tests.length===1),'Expected exactly one project execution per selected test');
 console.log('Selected:',group.file,found.map(s=>s.title));
 const execution=run(process.execPath,[playwright,...args],'browser-'+i+'-results.json');
 const report=JSON.parse(execution.stdout),actual=specs(report);
 const record={file:group.file,titles:group.titles,exitCode:execution.status,stats:report.stats,tests:actual.map(s=>({title:s.title,tests:s.tests.map(t=>({expectedStatus:t.expectedStatus,status:t.status,results:t.results.map(r=>r.status)}))}))};
 summary.browser.push(record);save();
 console.log(JSON.stringify(record,null,2));
 assert.equal(execution.status,0,'Selected browser test failed');
 assert.deepEqual(actual.map(s=>s.title).sort(),[...group.titles].sort(),'Executed titles differ from request');
 assert(actual.every(s=>s.tests.length===1&&s.tests.every(t=>t.expectedStatus==='passed'&&t.status==='expected'&&t.results.length===1&&t.results[0].status==='passed')),'Skipped, flaky, expected failure or missing execution');
 assert.equal(report.stats.expected,group.titles.length);
 for(const key of ['unexpected','flaky','skipped'])assert.equal(report.stats[key],0,'Unexpected '+key);
}
for(const [i,file] of request.engine.entries()){
 assert(typeof file==='string'&&permittedEngine.has(file)&&fs.existsSync(file),'Engine file not in established full suite');
 assert(!seen.has(file),'Duplicate engine file');seen.add(file);
 const p=run(process.execPath,['--experimental-strip-types',file],'engine-'+i+'.log');
 summary.engine.push({file,exitCode:p.status});save();
 process.stdout.write(p.stdout??'');
 assert.equal(p.status,0,'Selected engine test failed');
}
summary.status='PASS';save();
console.log('Focused checks passed. No release artifact or publication approval produced.');
