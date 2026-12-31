// node macro.mjs '<json>' [save]   close-ups of the Core. Made the picture that stood in for the founder's photograph (assets/founder/reserved-*.webp); no page uses it any more
import { chromium } from 'playwright-core'; import sharp from 'sharp';
const S='shots/', O='../../assets/founder/';
const jobs=JSON.parse(process.argv[2]); const save=process.argv[3]==='save';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1200,height:1500}}); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:4173/_lab/core.html'); await p.waitForFunction(()=>window.ready,null,{timeout:25000});
for(const j of jobs){ const url=await p.evaluate(o=>{window.pose(o);return document.getElementById('c').toDataURL('image/png')},{...j,w:1120,h:1400,dpr:2});
 const buf=Buffer.from(url.split(',')[1],'base64'); const flat=await sharp(buf).flatten({background:'#080A0D'}).png().toBuffer();
 await sharp(flat).resize(700).png().toFile(S+j.name+'.png');
 if(save){ for(const [w,q] of [[1120,80],[640,78]]){ const i=await sharp(flat).resize(w).webp({quality:q,effort:6}).toFile(O+`reserved-${w}.webp`); console.log(w,i.height,Math.round(i.size/1024)+'KB'); } } }
await b.close();
