// npm run check   builds the site, validates the HTML and runs the main tests in Chrome.
// One line per test, details only where something is wrong. Starts the preview server itself if it isn't running.
import { spawn } from 'node:child_process'; import { readdirSync, readFileSync, mkdirSync } from 'node:fs'; import { HtmlValidate } from 'html-validate';
const ROOT='../../', ADDRESS='http://localhost:4173/', began=Date.now(); mkdirSync('shots',{recursive:true});
const run=(...a)=>new Promise(done=>{ const c=spawn(process.execPath,a), out=[]; c.stdout.on('data',d=>out.push(d)); c.stderr.on('data',d=>out.push(d)); c.on('close',code=>done({code,out:Buffer.concat(out).toString().trim()})); });
let failed=0; const say=(name,ok,detail,s)=>{ failed+=!ok; console.log((ok?'ok      ':'FAILED  ')+name+(s?'  '+s+' s':'')+(ok?'':'\n'+detail.split('\n').slice(0,14).map(l=>'          '+l).join('\n'))); };

const build=await run('../build.mjs'); say('build, links, anchors, pictures',build.code===0,build.out);

const html=new HtmlValidate(JSON.parse(readFileSync('.htmlvalidate.json','utf8'))), wrong=[];
for(const f of readdirSync(ROOT).filter(f=>f.endsWith('.html'))){ const r=await html.validateFile(ROOT+f); for(const x of r.results) for(const m of x.messages) wrong.push(f+':'+m.line+' '+m.message); }
say('valid HTML',!wrong.length,wrong.join('\n'));

const answers=()=>fetch(ADDRESS).then(r=>r.ok,()=>false); let server;
if(!await answers()){ server=spawn(process.execPath,['serve.mjs',ROOT,'4173','lab']); for(let i=0;i<40&&!await answers();i++) await new Promise(r=>setTimeout(r,100)); }

/* name, how the last line reads when all is well, command. Three at a time: more would make the timed ones unreliable */
const lanes=[
 [['contact form, both ways of sending',/ALL PASSED$/,'form.mjs'],['menu, dropdown, keyboard',/ALL PASSED$/,'nav.mjs'],['nothing stays invisible, also on short and zoomed screens',/nothing stays invisible$/,'unseen.mjs'],['note in the hero stays clear of the object',/all clear$/,'heronote.mjs']],
 [['errors, width, layout shifts on desktop',/ 0 with findings$/,'qc.mjs','1440x900,1180x820,1366x641'],['the same on tablet and phones',/ 0 with findings$/,'qc.mjs','820x1180,390x844,844x390,320x568','touch'],['reduced motion',/ 0 with findings$/,'reduced.mjs'],['links to a section arrive there at once',/, 0 wrong$/,'sections.mjs']],
 [['the section on the model, held and flowing',/no faults$/,'axis.mjs','1440x900,1024x768,390x844x2,844x390'],['every plate of the Core is whole',/ 0 wrong$/,'plates.mjs'],['pages stay still while they arrive in pieces',/ 0 with something moving$/,'arrive.mjs'],['accessibility, 11 pages on desktop and phone',o=>!/: [1-9]\d* issues/.test(o)&&(o.match(/: 0 issues/g)||[]).length===22,'axe.mjs'],['enlarged pictures, pages without JavaScript',/ALL PASSED$/,'lightbox-nojs.mjs'],['Technology drawing: texts stay apart',/all good$/,'syslist.mjs']]
];
const test=async lane=>{ for(const [name,good,...cmd] of lane){ const t=Date.now(), r=await run(...cmd); say(name,r.code===0&&(typeof good==='function'?good(r.out):good.test(r.out)),r.out.split('\n').filter(l=>!/^(PASS|ok) /.test(l)).join('\n'),Math.round((Date.now()-t)/1000)); } };
await Promise.all(lanes.map(test));
await test([['the Core in every mode, also without 3D',/ALL PASSED$/,'core.mjs']]); // counts drawings per second, so it runs alone
server?.kill(); const total=3+lanes.flat().length;
console.log(`\n${failed?failed+' of '+total+' need a look':'All '+total+' passed'} in ${Math.round((Date.now()-began)/1000)} s`); process.exitCode=failed?1:0;
