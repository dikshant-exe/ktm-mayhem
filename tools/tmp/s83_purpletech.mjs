// probe: pixel values of the purple streak on s83_gold_north left facade
import { PNG } from 'pngjs';
import fs from 'node:fs';
const png = PNG.sync.read(fs.readFileSync('shots/s83_gold_north.png'));
// streak approx x 0-170, y 245-258 (bar across cream building)
let n=0, sr=0, sg=0, sb=0, mx=0, mxat='';
for (let y=240; y<265; y++) for (let x=0; x<175; x++) {
  const i=(y*png.width+x)*4, r=png.data[i], g=png.data[i+1], b=png.data[i+2];
  if (r>100 && b>100 && g<r*0.6 && g<b*0.6) { n++; sr+=r; sg+=g; sb+=b; const s=r+g+b; if (s>mx){mx=s; mxat=`${x},${y} rgb(${r},${g},${b})`;} }
}
console.log('purple px:', n, n?('mean '+Math.round(sr/n)+','+Math.round(sg/n)+','+Math.round(sb/n)+' max '+mxat):'');
