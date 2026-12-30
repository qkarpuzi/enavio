import { chromium } from 'playwright-core';
const jobs=JSON.parse(process.argv[2]); const out='shots/';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
await Promise.all(jobs.map(async j=>{ const c=await b.newContext({viewport:{width:j.w||1600,height:j.h||900},deviceScaleFactor:j.dpr||1}); const p=await c.newPage();
p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(j.name,'['+m.type()+']',m.text().slice(0,700))}); p.on('pageerror',e=>console.log(j.name,'PAGEERROR',e.message));
await p.goto('http://localhost:4173/_lab/stage.html?at='+j.at+(j.q||'')); await p.waitForFunction(()=>window.ready,null,{timeout:25000}).catch(()=>console.log('not ready'));
await p.evaluate(y=>{const el=document.getElementById(y.at); const r=el.getBoundingClientRect(); window.scrollTo(0,scrollY+r.top+(y.off||0)*innerHeight-(innerHeight-r.height)/2*(y.center?1:0));},j); await p.waitForTimeout(j.wait||1800);
const i=await p.evaluate(()=>({boot:Math.round(window.boot),tris:core.renderer.info.render.triangles,calls:core.renderer.info.render.calls,tier:core.tier.name})); await p.screenshot({path:out+j.name+'.png'}); console.log(j.name,JSON.stringify(i)); await c.close(); }));
await b.close();
