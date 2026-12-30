// contact sheet: node sheet.mjs <out> <cols> <img...>
import sharp from 'sharp'; const [,,out,cols,...im]=process.argv; const dir='shots/';
const m=await Promise.all(im.map(async f=>{const s=sharp(dir+f+'.png');const d=await s.metadata();return{f,w:d.width,h:d.height}})); const W=Math.max(...m.map(a=>a.w)),H=Math.max(...m.map(a=>a.h)),c=+cols,r=Math.ceil(m.length/c);
await sharp({create:{width:W*c+(c-1)*6,height:H*r+(r-1)*6,channels:3,background:'#444'}}).composite(m.map((a,i)=>({input:dir+a.f+'.png',left:(i%c)*(W+6),top:Math.floor(i/c)*(H+6)}))).png().toFile(dir+out+'.png'); console.log(out,W*c,H*r);
