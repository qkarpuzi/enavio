// node arrive.mjs [page,...] [WxH,...]   delivers every page in slow pieces, as on a weak connection, and reports what moves meanwhile
// The opening comes in small pieces, so that the page is met at every possible break. Needs the preview on port 4173 for styles, scripts and pictures.
import http from 'node:http'; import { readFileSync } from 'node:fs'; import { chromium } from 'playwright-core';
const PIECE=3000, PAUSE=90, OPENING=7000, SMALL=420, LIMIT=.02; // bytes, milliseconds, bytes, bytes, layout shift (0.1 is where it counts as bad)
const server=http.createServer(async(q,r)=>{ const u=new URL(q.url,'http://x').pathname;
  if(!u.endsWith('.html')){ const a=await fetch('http://localhost:4173'+q.url); r.writeHead(a.status,{'content-type':a.headers.get('content-type')}); return r.end(Buffer.from(await a.arrayBuffer())); }
  const html=readFileSync('../..'+u); r.writeHead(200,{'content-type':'text/html; charset=utf-8'}); const main=html.indexOf('<main'); let i=0;
  while(i<html.length){ const n=i<main?Math.min(PIECE,main-i):i<main+OPENING?SMALL:PIECE; r.write(html.subarray(i,i+n)); i+=n; await new Promise(z=>setTimeout(z,n===SMALL?60:PAUSE)); } r.end(); }).listen(0);
await new Promise(z=>server.on('listening',z)); const at='http://localhost:'+server.address().port+'/';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const pages=(process.argv[2]||'index,engineering,work,technology,about,assistant,contact').split(','), sizes=(process.argv[3]||'1440x900,820x1180,390x844').split(','), jobs=sizes.flatMap(z=>pages.map(p=>({p,z}))), n=jobs.length; let moving=0;
await Promise.all(Array.from({length:3},async()=>{ while(jobs.length){ const {p,z}=jobs.shift(), [width,height]=z.split('x').map(Number), touch=width<900, x=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}), g=await x.newPage();
  await g.addInitScript(()=>{ window.__s=[]; new PerformanceObserver(l=>{ for(const e of l.getEntries()) window.__s.push({by:e.value,what:(e.sources||[]).map(s=>(s.node?.className||s.node?.nodeName||'?')+' '+Math.round(s.previousRect.y)+'>'+Math.round(s.currentRect.y)).join(', ')}); }).observe({type:'layout-shift',buffered:true}); });
  await g.goto(at+p+'.html',{waitUntil:'load'}); await g.waitForTimeout(700); const s=await g.evaluate(()=>window.__s), sum=s.reduce((a,e)=>a+e.by,0);
  if(sum>LIMIT){ moving++; console.log(p+' '+z+'  '+sum.toFixed(3)); for(const e of s.sort((a,c)=>c.by-a.by).slice(0,3)) console.log('   '+e.by.toFixed(3)+' '+e.what.slice(0,200)); } await x.close(); } }));
await b.close(); server.close(); console.log(`${n} arrivals, ${moving} with something moving`);
