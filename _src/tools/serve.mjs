// Static server that behaves like GitHub Pages: extensionless URLs, 404.html, gzip off.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
fs.mkdirSync(new URL('./shots/',import.meta.url),{recursive:true}); // the checks and picture scripts write here
const root=path.resolve(process.argv[2]); const port=+process.argv[3]||4173; const extra=process.argv[4]&&path.resolve(process.argv[4]);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.ico':'image/x-icon','.xml':'application/xml','.txt':'text/plain','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary'};
http.createServer((q,r)=>{
  let u=decodeURIComponent(new URL(q.url,'http://x').pathname); let base=root;
  if(extra&&u.startsWith('/_lab/')){base=extra;u=u.slice(5);}
  let f=path.join(base,u); if(!f.startsWith(base)){r.writeHead(403);return r.end();}
  if(u.endsWith('/'))f=path.join(f,'index.html');
  if(!fs.existsSync(f)&&fs.existsSync(f+'.html'))f+='.html';
  let code=200; if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){code=404;f=path.join(root,'404.html');if(!fs.existsSync(f)){r.writeHead(404);return r.end('404');}}
  r.writeHead(code,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'no-store'}); fs.createReadStream(f).pipe(r);
}).listen(port,()=>console.log('http://localhost:'+port));
