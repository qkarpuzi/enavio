// node og.mjs [save] [page,...]   the pictures shown when a page is shared, from lab/og.html. "save" writes them to assets/og/
import { chromium } from 'playwright-core'; import sharp from 'sharp';
const S='shots/', O='../../assets/og/', save=process.argv[2]==='save', only=process.argv[3]?.split(',');
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}); const p=await b.newPage({viewport:{width:1300,height:800},deviceScaleFactor:2});
p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url())); await p.goto('http://localhost:4173/_lab/og.html'); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(700);
for(const id of ['home','engineering','work','technology','about','contact','assistant'].filter(id=>!only||only.includes(id))){ const buf=await p.locator('#'+id).screenshot(); await sharp(buf).resize(1200,630).png().toFile(S+'og-'+id+'.png'); if(save){ const i=await sharp(buf).resize(1200,630).jpeg({quality:86,mozjpeg:true,chromaSubsampling:'4:4:4'}).toFile(O+id+'.jpg'); console.log(id,Math.round(i.size/1024)+'KB'); } }
await b.close();
