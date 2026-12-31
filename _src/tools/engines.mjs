// node engines.mjs <webkit|firefox> [shots]   every page in Safari's engine or Firefox: errors, width, pictures, content that stays hidden
// needs PLAYWRIGHT_BROWSERS_PATH and `playwright-core install webkit firefox`
import * as pw from 'playwright-core';
const kind=process.argv[2], shots=process.argv[3]==='shots', b=await pw.default[kind].launch({headless:true}); let bad=0;
const pages=['','engineering.html','work.html','technology.html','about.html','contact.html','assistant.html','privacy.html','terms.html','legal.html','404.html'], jobs=[[1440,900],[390,844],[820,1180]].flatMap(s=>pages.map(p=>[p,...s]));
await Promise.all(Array.from({length:4},async()=>{ while(jobs.length){ const [u,w,h]=jobs.shift(), phone=w<900, name=`${kind}-${(u||'index').replace('.html','')}-${w}`;
 const c=await b.newContext({viewport:{width:w,height:h},hasTouch:phone,...(kind==='webkit'&&phone?{isMobile:true}:{})}); const p=await c.newPage(), log=[]; p.on('pageerror',e=>log.push('ERROR '+e.message.slice(0,160))); p.on('console',m=>m.type()==='error'&&log.push('console: '+m.text().slice(0,160)));
 try{ await p.goto('http://localhost:4173/'+u,{waitUntil:'load'}); await p.waitForTimeout(900); if(shots) await p.screenshot({path:`shots/${name}.png`});
 const r=await p.evaluate(async()=>{ document.documentElement.style.scrollBehavior='auto'; const H=()=>document.documentElement.scrollHeight; for(let y=0;y<H();y+=innerHeight*.7){ scrollTo(0,y); await new Promise(r=>setTimeout(r,60)); } await new Promise(r=>setTimeout(r,2300)); const W=document.documentElement.clientWidth, out=[]; if(document.documentElement.scrollWidth>W) out.push('WIDER '+document.documentElement.scrollWidth);
  for(const i of document.images) if(i.complete&&!i.naturalWidth&&i.getAttribute('src')) out.push('BROKEN '+i.currentSrc.slice(-40));
  const hidden=()=>{ const t=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT), out=[]; for(let n;n=t.nextNode();){ if(n.data.trim().length<2) continue; const e=n.parentElement; if(e.closest('li')?.querySelector('[aria-expanded=false]')||e.closest('[hidden],dialog,.sr,script,style,svg,[aria-hidden=true],noscript')||!e.getClientRects().length) continue; let o=1; for(let a=e;a;a=a.parentElement) o*=+getComputedStyle(a).opacity; if(o<.45) out.push(e); } return out; };
  let hid=hidden(); for(let i=0;hid.length&&i<4;i++){ hid[0].scrollIntoView({block:'center'}); await new Promise(r=>setTimeout(r,2600)); hid=hidden(); } // a quick walk can leap past something that waits to be seen: look at it before calling it hidden
  if(hid.length) out.push(hid.length+' HIDDEN "'+hid[0].textContent.trim().slice(0,30)+'"');
  return {out,live:!!document.querySelector('.core-canvas.is-live'),gl:!!document.createElement('canvas').getContext('webgl2')}; });
 const all=[...r.out,...new Set(log)]; bad+=all.length; console.log(name.padEnd(30),(all.join(' | ')||'ok')+(u===''?`   (WebGL ${r.gl}, live ${r.live})`:'')); }catch(e){ bad++; console.log(name,'FAILED',e.message.slice(0,160)); } await c.close(); } }));
await b.close(); console.log(kind+': '+(bad?bad+' findings':'all fine'));
