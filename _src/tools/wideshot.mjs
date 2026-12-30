// node wideshot.mjs '[{name,...pose}]' [save file]   wide pictures of the Core
import { chromium } from 'playwright-core'; import sharp from 'sharp';
const S='shots/', O='../../assets/core/';
const jobs=JSON.parse(process.argv[2]); const save=process.argv[3]==='save';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1200,height:700}}); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:4173/_lab/core.html'); await p.waitForFunction(()=>window.ready,null,{timeout:25000});
for(const j of jobs){ const w=j.pw||1200,h=j.ph||520,dpr=save?(j.dpr||3):1.5; const url=await p.evaluate(o=>{window.pose(o);return document.getElementById('c').toDataURL('image/png')},{...j,w,h,dpr});
 const flat=await sharp(Buffer.from(url.split(',')[1],'base64')).flatten({background:j.bg||'#080A0D'}).png().toBuffer();
 await sharp(flat).resize(1200).png().toFile(S+j.name+'.png');
 if(save) for(const [ww,q] of (j.sizes||[[2200,78],[1100,76]])){ const i=await sharp(flat).resize(ww).webp({quality:q,effort:6}).toFile(O+`${j.file}-${ww}.webp`); console.log(j.file,ww,i.height,Math.round(i.size/1024)+'KB'); } }
await b.close();
