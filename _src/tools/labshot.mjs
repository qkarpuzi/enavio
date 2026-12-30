import { chromium } from 'playwright-core';
const jobs=JSON.parse(process.argv[2]); const out='shots/';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1700,height:1400}});
p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('['+m.type()+']',m.text().slice(0,900))}); p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.goto('http://localhost:4173/_lab/core.html'); await p.waitForFunction(()=>window.ready,null,{timeout:25000}).catch(()=>console.log('not ready'));
for(const j of jobs){ const i=await p.evaluate(o=>window.pose(o),j); await p.locator('#c').screenshot({path:out+j.name+'.png'}); console.log(j.name,JSON.stringify(i)); }
await b.close();
