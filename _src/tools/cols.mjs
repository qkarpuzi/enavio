// node cols.mjs <shot> [cols] : cuts a tall full-page shot into columns so it can be read
import sharp from 'sharp';
const S='shots/'; const [,,name,c='8',width='620']=process.argv;
const f=S+name+'.png', {width:w,height:h}=await sharp(f,{limitInputPixels:false}).metadata(), n=+c, seg=Math.ceil(h/n), W=+width, H=Math.round(seg*W/w);
const parts=await Promise.all(Array.from({length:n},async(_,i)=>({input:await sharp(f,{limitInputPixels:false}).extract({left:0,top:i*seg,width:w,height:Math.min(seg,h-i*seg)}).resize({width:W}).toBuffer(),left:i*(W+8),top:0})));
await sharp({create:{width:n*(W+8),height:H,channels:3,background:'#555'}}).composite(parts).png().toFile(S+name+'-cols.png'); console.log(name+'-cols',n*(W+8),H);
