// node heronote.mjs   is anything of the object under the small note in the hero? (real browser windows, not screen sizes)
import { chromium } from 'playwright-core'; import sharp from 'sharp';
const sizes=[[1280,585],[1280,689],[1366,641],[1366,768],[1440,789],[1440,900],[1536,730],[1600,789],[1680,920],[1920,950],[1920,1080],[2560,1310],[1180,820],[1110,700]]; let bad=0;
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-3d-apis']});
await Promise.all(Array.from({length:4},async()=>{ while(sizes.length){ const [w,h]=sizes.shift(); const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}); const p=await c.newPage(); await p.goto('http://localhost:4173/',{waitUntil:'load'}); await p.waitForTimeout(500);
 const r=await p.evaluate(()=>{ const n=document.querySelector('.hero-note'), q=n.getBoundingClientRect(); n.style.visibility='hidden'; return q.width?{x:q.left-8,y:q.top-8,width:q.width+16,height:q.height+16}:null; });
 if(!r){ console.log(`${w}x${h}`.padEnd(10),'no note'); await c.close(); continue; }
 const s=await sharp(await p.screenshot({clip:r})).greyscale().stats(), m=s.channels[0].max, f=m>58; bad+=f; console.log(`${w}x${h}`.padEnd(10),f?'OBJECT UNDER THE NOTE':'clear','brightest',m); await c.close(); } })); await b.close(); console.log(bad?bad+' sizes need work':'all clear');
