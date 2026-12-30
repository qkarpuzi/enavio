// node page.mjs '<json>'  one job or a list. Each job:
// {url,name,w,h,dpr,steps:[{at:sel|number,dy,click,hover,eval,wait,name,clip}],full,reduced,nogl,nojs,touch}
import { chromium } from 'playwright-core';
const S='shots/';
const asked=[].concat(JSON.parse(process.argv[2])); const jobs=[];
// long runs without clicks are cut into parts of four steps that run side by side
for(const j of asked){ const st=j.steps||[{at:0}]; if(st.length>4&&!st.some(s=>s.click||s.key||s.eval||s.noshot||s.hover)&&!j.whole){ st.forEach((s,i)=>s.name??=String(i+1)); for(let i=0;i<st.length;i+=4) jobs.push({...j,steps:st.slice(i,i+4),full:j.full&&i===0}); } else jobs.push(j); }
const launch=(nogl)=>chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:nogl?['--disable-gpu','--disable-3d-apis']:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const browsers={}; 
async function run(j){
  const key=j.nogl?'n':'g'; const b=await (browsers[key]??=launch(j.nogl));
  const c=await b.newContext({viewport:{width:j.w||1440,height:j.h||900},deviceScaleFactor:j.dpr||1,reducedMotion:j.reduced?'reduce':'no-preference',javaScriptEnabled:!j.nojs,hasTouch:!!j.touch,isMobile:!!j.touch});
  const p=await c.newPage(); const log=[];
  p.on('console',m=>{if(['error','warning'].includes(m.type()))log.push('['+m.type()+'] '+m.text().slice(0,300))}); p.on('pageerror',e=>log.push('PAGEERROR '+e.message)); p.on('requestfailed',r=>log.push('FAILED '+r.url())); p.on('response',r=>{if(r.status()>=400)log.push(r.status()+' '+r.url())});
  if(!j.nojs) await p.addInitScript(()=>{window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch{}});
  await p.goto('http://localhost:4173'+j.url,{waitUntil:'load'}); await p.waitForTimeout(j.settle??1100);
  const out=[]; let n=0;
  for(const s of j.steps||[{at:0}]){ 
    if(s.at!==undefined&&!j.nojs) await p.evaluate(([at,dy])=>{document.documentElement.style.scrollBehavior='auto';const y=typeof at==='number'?at:(document.querySelector(at).getBoundingClientRect().top+scrollY);scrollTo(0,Math.max(0,y+(dy||0)))},[s.at,s.dy]);
    if(s.wait0) await p.waitForTimeout(s.wait0);
    if(s.hover) await p.hover(s.hover); if(s.click) await p.click(s.click); if(s.eval) out.push('eval '+JSON.stringify(await p.evaluate(s.eval))); if(s.key) for(const k of [].concat(s.key)) await p.keyboard.press(k);
    await p.waitForTimeout(s.wait??700); const f=`${j.name}-${s.name||++n}`; if(!s.noshot) { if(s.el) await p.locator(s.el).first().screenshot({path:S+f+'.png'}); else await p.screenshot({path:S+f+'.png'}); out.push(f); } }
  if(j.full){ await p.screenshot({path:S+j.name+'-full.png',fullPage:true}); out.push(j.name+'-full'); }
  if(!j.nojs){ const m=await p.evaluate(()=>{const W=document.documentElement.clientWidth;const over=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||r.right<=W+1&&r.left>=-1)return false;for(let a=e.parentElement;a;a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX!=='visible'&&a!==document.body)return false}return getComputedStyle(e).position!=='fixed'&&!e.closest('svg')}).slice(0,6).map(e=>e.tagName+'.'+(e.className.baseVal??e.className)+' '+Math.round(e.getBoundingClientRect().left)+'..'+Math.round(e.getBoundingClientRect().right));return{cls:+window.__cls.toFixed(4),scrollW:document.documentElement.scrollWidth,W,over,h:document.documentElement.scrollHeight,live:!!document.querySelector('.core-canvas.is-live')}}); out.push(JSON.stringify(m)); }
  console.log(j.name+': '+out.join(' | ')+(log.length?'\n   '+[...new Set(log)].join('\n   '):'')); await c.close();
}
const queue=[...jobs]; await Promise.all(Array.from({length:Math.min(5,queue.length)},async()=>{while(queue.length) await run(queue.shift())})); for(const b of Object.values(browsers)) await (await b).close();
