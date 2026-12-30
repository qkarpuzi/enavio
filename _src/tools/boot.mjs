import { chromium } from 'playwright-core'; import {mkdtempSync} from 'fs'; import {tmpdir} from 'os'; import path from 'path';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-shader-disk-cache']});
const c=await b.newContext({viewport:{width:1440,height:900}}); const p=await c.newPage(); p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.addInitScript(()=>{window.lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>lt.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true});});
await p.goto('http://localhost:4173/_lab/stage.html?at=hero'); await p.waitForFunction(()=>window.ready,null,{timeout:20000}); await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>({boot:Math.round(window.boot),longtasks:lt})))); 
// disposal
console.log(JSON.stringify(await p.evaluate(()=>{const i=core.renderer.info; const before={...i.memory}; core.dispose(); return {before,after:{...i.memory},programs:i.programs?.length,canvas:document.querySelectorAll('canvas').length};})));
await b.close();
