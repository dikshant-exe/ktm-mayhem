import { PNG } from 'pngjs'; import fs from 'node:fs';
const [file, x0, x1, y0, y1] = process.argv.slice(2);
const png = PNG.sync.read(fs.readFileSync(file));
let n=0,s=0,s2=0, r=0,g=0,b=0;
for (let y=+y0; y<+y1; y++) for (let x=+x0; x<+x1; x++) {
  const i=(y*png.width+x)*4; const R=png.data[i],G=png.data[i+1],B=png.data[i+2];
  const L=(R+G+B)/3; s+=L; s2+=L*L; n++; r+=R; g+=G; b+=B;
}
const mean=s/n;
console.log(file, JSON.stringify({mean:+mean.toFixed(1), sd:+Math.sqrt(s2/n-mean*mean).toFixed(1), rgb:[Math.round(r/n),Math.round(g/n),Math.round(b/n)]}));
