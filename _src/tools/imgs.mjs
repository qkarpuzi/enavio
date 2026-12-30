// every picture on every page, brought into view one by one: does it load?
import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const pages=['index','engineering','work','technology','about','assistant','contact'], jobs=pages.flatMap(p=>[[p,820,1180,1],[p,390,844,2],[p,1440,900,1]]); let n=0,bad=0;
await Promise.all(Array.from({length:4},async()=>{ while(jobs.length){ const [p,w,h,d]=jobs.shift(); const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:d}); const g=await c.newPage(); await g.goto(`http://localhost:4173/${p}.html`);
 const r=await g.evaluate(async()=>{ const out=[]; let n=0; for(const i of document.images){ if(!i.getAttribute('src')||!i.checkVisibility()) continue; n++; i.scrollIntoView({block:'center',behavior:'instant'}); const t=performance.now(); while(!(i.complete&&i.naturalWidth)&&performance.now()-t<4000) await new Promise(z=>setTimeout(z,30)); if(!i.naturalWidth) out.push(i.currentSrc||i.src); else { const q=i.getBoundingClientRect(), need=q.width*devicePixelRatio; if(getComputedStyle(i).objectFit==='fill'&&q.width>20&&Math.abs(q.width/q.height-i.naturalWidth/i.naturalHeight)>.03) out.push('STRETCHED '+i.currentSrc+' '+(q.width/q.height).toFixed(2)+' vs '+(i.naturalWidth/i.naturalHeight).toFixed(2)); } } return {n,out}; });
 n+=r.n; bad+=r.out.length; if(r.out.length) console.log(p,w,r.out.join('\n   ')); await c.close(); } }));
console.log(n+' pictures, '+bad+' with a problem'); await b.close();
