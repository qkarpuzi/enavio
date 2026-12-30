// where start-up time goes, with a cold shader cache: node profile.mjs [w] [h]
import { chromium } from 'playwright-core';
const [w=1440,h=900]=process.argv.slice(2).map(Number);
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-shader-disk-cache']});
const c=await b.newContext({viewport:{width:w,height:h}}); const p=await c.newPage(); const s=await c.newCDPSession(p);
await p.addInitScript(()=>{window.lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true});});
await s.send('Profiler.enable'); await s.send('Profiler.setSamplingInterval',{interval:500}); await s.send('Profiler.start');
await p.goto('http://localhost:4173/_lab/stage.html?at=hero'); await p.waitForFunction(()=>window.ready,null,{timeout:20000}); await p.waitForTimeout(500);
const {profile}=await s.send('Profiler.stop'); const by=new Map(profile.nodes.map(n=>[n.id,n])), par=new Map(); for(const n of profile.nodes) for(const k of n.children||[]) par.set(k,n.id);
const self=new Map(); profile.samples.forEach((id,i)=>self.set(id,(self.get(id)||0)+(profile.timeDeltas[i]||0)/1000));
const name=n=>n.callFrame.functionName+' '+n.callFrame.url.split('/').pop().split('?')[0]+':'+n.callFrame.lineNumber;
const flat={}, incl={}; for(const [id,t] of self){ const n=by.get(id); flat[name(n)]=(flat[name(n)]||0)+t; const seen=new Set(); for(let k=id;k;k=par.get(k)){ const m=name(by.get(k)); if(!seen.has(m)){ seen.add(m); incl[m]=(incl[m]||0)+t; } } }
const top=(o,n)=>Object.entries(o).filter(([k])=>!/^\((idle|program|root)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>v.toFixed(0).padStart(6)+' ms  '+k).join('\n');
const under=(root,n)=>{ const o={}; for(const [id,t] of self){ const chain=[]; for(let k=id;k;k=par.get(k)) chain.push(name(by.get(k))); const i=chain.findIndex(x=>x.startsWith(root+' ')); if(i<0) continue; for(const m of new Set(chain.slice(0,i+1))) o[m]=(o[m]||0)+t; } return top(o,n); }; for(const r of (process.env.UNDER||'').split(',').filter(Boolean)) console.log('UNDER '+r+'\n'+under(r,22));
console.log('long tasks [start, length]',JSON.stringify(await p.evaluate(()=>lt)),'boot',await p.evaluate(()=>Math.round(window.boot))); console.log('SELF\n'+top(flat,14)); console.log('INCLUDING CALLS\n'+top(incl,34)); await b.close();
