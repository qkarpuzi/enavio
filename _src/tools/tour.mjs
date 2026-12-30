// node tour.mjs <page,...> <WxH> [touch] [cols] [scale]   screens through whole pages, joined into sheets of 6 (desktop) or 8 (phone)
// each page is walked by several browser tabs at once, every tab taking its own stretch
import * as pw from 'playwright-core'; import sharp from 'sharp';
const [,,list,size,mode='-',c,s]=process.argv; const [w,h]=size.split('x').map(Number), touch=mode.includes('touch'), S='shots/';
const cols=+c||(w<600?8:3), scale=+s||(w<600?.62:.5), per=w<600?cols:cols*2, tabs=5;
const engine=process.env.ENGINE||'chromium'; // ENGINE=webkit or firefox (see engines.mjs)
const b=await pw.default[engine].launch(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']}:{headless:true});
const open=async(name,log)=>{ const x=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,...(engine==='firefox'?{}:{isMobile:touch}),deviceScaleFactor:1,reducedMotion:mode.includes('reduced')?'reduce':'no-preference'}); const p=await x.newPage(); p.on('pageerror',e=>log.push(e.message)); p.on('console',m=>m.type()==='error'&&log.push(m.text()));
 await p.goto('http://localhost:4173/'+(name==='index'?'':name+'.html'),{waitUntil:'load'}); await p.waitForTimeout(700);
 await p.evaluate(async()=>{document.documentElement.style.scrollBehavior='auto';for(const i of document.images)i.loading='eager';await Promise.race([Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r}))),new Promise(r=>setTimeout(r,4000))])});
 return {x,p}; };
for(const name of list.split(',')){ const log=[], first=await open(name,log), H=await first.p.evaluate(()=>document.documentElement.scrollHeight), ys=[]; for(let y=0;y<H-90;y+=h-90){ ys.push(y); if(y+h>=H) break; }
 const shots=[], n=Math.min(tabs,Math.ceil(ys.length/4)), size=Math.ceil(ys.length/n);
 await Promise.all(Array.from({length:n},async(_,t)=>{ const {x,p}=t?await open(name,log):first; for(let i=t*size;i<Math.min(ys.length,(t+1)*size);i++){ await p.evaluate(v=>scrollTo(0,v),ys[i]); await p.waitForTimeout(ys[i]?(i===t*size?1100:700):1500); shots[i]=await p.screenshot(); } await x.close(); }));
 const W=Math.round(w*scale), HH=Math.round(h*scale); let k=0;
 for(let i=0;i<shots.length;i+=per){ const part=shots.slice(i,i+per), rows=Math.ceil(part.length/cols); const im=await Promise.all(part.map(async(q,j)=>({input:await sharp(q).resize(W,HH,{fit:'fill'}).toBuffer(),left:(j%cols)*(W+6),top:Math.floor(j/cols)*(HH+6)}))); const f=`${engine==='chromium'?'':engine+'-'}tour-${name}-${w}-${++k}`; await sharp({create:{width:cols*(W+6)-6,height:rows*(HH+6)-6,channels:3,background:'#5a3040'}}).composite(im).png().toFile(S+f+'.png'); }
 console.log(name,H,k+' sheets',[...new Set(log)].join(' | ')); }
await b.close();
