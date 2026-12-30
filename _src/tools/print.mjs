// node print.mjs <page,...>   what a page looks like printed or saved as PDF (shots/print-*.pdf)
import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-3d-apis']});
await Promise.all((process.argv[2]||'legal').split(',').map(async n=>{ const p=await b.newPage(); await p.goto('http://localhost:4173/'+(n==='index'?'':n+'.html'),{waitUntil:'load'}); await p.waitForTimeout(500); await p.pdf({path:`shots/print-${n}.pdf`,format:'A4',printBackground:false}); console.log('print-'+n); })); await b.close();
