// s90: pixel-diff two sweeps + column-band energy metric on the right giant.
import { PNG } from 'pngjs';
import fs from 'node:fs';
const [fa, fb] = process.argv.slice(2);
const A = PNG.sync.read(fs.readFileSync(fa)), B = PNG.sync.read(fs.readFileSync(fb));
let n = 0, sum = 0, mx = 0;
for (let i = 0; i < A.data.length; i += 4) {
  const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i+1] - B.data[i+1]) + Math.abs(A.data[i+2] - B.data[i+2]);
  sum += d; if (d > mx) mx = d; n++;
}
console.log('mean diff/px', (sum / n / 3).toFixed(2), 'max', mx);
// column luminance variance in the right-giant crop (streak energy)
const lum = (P, x, y) => (P.data[(y*P.width+x)*4] + P.data[(y*P.width+x)*4+1] + P.data[(y*P.width+x)*4+2]) / 3;
for (const [name, P] of [['a', A], ['b', B]]) {
  const cols = [];
  for (let x = 690; x < 1110; x++) { let s = 0; for (let y = 60; y < 340; y++) s += lum(P, x, y); cols.push(s / 280); }
  const m = cols.reduce((a, b) => a + b) / cols.length;
  const sd = Math.sqrt(cols.reduce((a, b) => a + (b - m) ** 2, 0) / cols.length);
  console.log(name, 'giant col-mean', m.toFixed(1), 'col-sd', sd.toFixed(2));
}
