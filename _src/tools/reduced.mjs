// with reduced motion nothing may stay hidden, dimmed or shifted, and nothing may run: node reduced.mjs
import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']}); let bad=0;
const jobs=['index','engineering','work','technology','about','assistant','contact','404'].flatMap(p=>[[p,1440,900],[p,390,844]]);
await Promise.all(Array.from({length:4},async()=>{ while(jobs.length){ const [p,w,h]=jobs.shift(); const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce',hasTouch:w<500,isMobile:w<500}); const g=await c.newPage(); const err=[]; g.on('pageerror',e=>err.push(e.message)); await g.goto(`http://localhost:4173/${p}.html`); await g.waitForTimeout(400);
 const r=await g.evaluate(async()=>{ const out=new Set(); document.documentElement.style.scrollBehavior='auto'; const step=innerHeight*.7;
  for(let y=0;y<document.documentElement.scrollHeight;y+=step){ scrollTo(0,y); await new Promise(z=>setTimeout(z,60));
   for(const a of document.getAnimations()){ if(a.playState==='running'&&(a.effect?.getComputedTiming().duration||0)>50) out.add('RUNS '+(a.animationName||a.transitionProperty)+' on '+(a.effect.target?.className||a.effect.target?.tagName)); }
   for(const e of document.querySelectorAll('main h1,main h2,main h3,main p,main li,main img,main dd,main figcaption,main a')){ const q=e.getBoundingClientRect(); if(q.height<4||q.width<4||q.bottom<90||q.top>innerHeight*.98||!e.checkVisibility()) continue; let o=1; for(let a=e;a&&a!==document.body;a=a.parentElement) o*=+getComputedStyle(a).opacity; if(o<.35&&!e.closest('[aria-hidden=true],.is-off,.is-live .still')&&!e.closest('li')?.querySelector('[aria-expanded=false]')) out.add('FAINT '+o.toFixed(2)+' '+e.tagName+'.'+e.className+' '+e.textContent.trim().slice(0,30)); } }
  return [...out]; });
 if(r.length||err.length){ bad++; console.log(p,w,'\n   '+[...r,...err].slice(0,8).join('\n   ')); } await c.close(); } })); await b.close(); console.log('16 checks, '+bad+' with findings');
