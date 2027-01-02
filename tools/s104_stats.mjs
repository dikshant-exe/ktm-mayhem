// s104: pixel stats over a rect (mean/sd per channel + % clipped white)
import { PNG } from 'pngjs';
import fs from 'node:fs';
const [,, inp, x, y, w, h] = process.argv;
const png = PNG.sync.read(fs.readFileSync(inp));
const X=+x, Y=+y, W=+w, H=+h;
const sums=[0,0,0], sq=[0,0,0]; let n=0, clip=0;
for (let j=Y;j<Y+H;j++) for (let i=X;i<X+W;i++) {
  const o=(j*png.width+i)*4;
  for (let c=0;c<3;c++){ const v=png.data[o+c]; sums[c]+=v; sq[c]+=v*v; }
  if (png.data[o]>250&&png.data[o+1]>250&&png.data[o+2]>250) clip++;
  n++;
}
const mean=sums.map(s=>s/n), sd=sq.map((s,i)=>Math.sqrt(s/n-mean[i]*mean[i]));
console.log(inp, `rect(${x},${y},${w},${h})`, 'mean', mean.map(v=>v.toFixed(1)).join(','), 'sd', sd.map(v=>v.toFixed(1)).join(','), 'clip%', (100*clip/n).toFixed(1));
