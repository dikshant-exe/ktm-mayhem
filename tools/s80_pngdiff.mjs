import { PNG } from 'pngjs';
import { readFileSync } from 'fs';
const [a, b] = process.argv.slice(2);
const A = PNG.sync.read(readFileSync(a)), B = PNG.sync.read(readFileSync(b));
let sum = 0, n = 0, maxd = 0;
for (let i = 0; i < A.data.length; i += 4) {
  const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i+1] - B.data[i+1]) + Math.abs(A.data[i+2] - B.data[i+2]);
  sum += d; n++; if (d > maxd) maxd = d;
}
console.log(a, 'vs', b, 'avg/channel-sum diff:', (sum / n).toFixed(2), 'max:', maxd);
