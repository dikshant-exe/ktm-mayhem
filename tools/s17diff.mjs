import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const [a, b, x, y, w, h] = [process.argv[2], process.argv[3], +(process.argv[4] || 0), +(process.argv[5] || 0), +(process.argv[6] || 1280), +(process.argv[7] || 720)];
const A = PNG.sync.read(readFileSync(a)), B = PNG.sync.read(readFileSync(b));
let sum = 0, n = 0, maxd = 0;
for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
  const k = (j * 1280 + i) * 4;
  const d = Math.abs(A.data[k] - B.data[k]) + Math.abs(A.data[k+1] - B.data[k+1]) + Math.abs(A.data[k+2] - B.data[k+2]);
  sum += d; n++; if (d > maxd) maxd = d;
}
console.log(a.split('/').pop(), 'vs', b.split('/').pop(), `region(${x},${y},${w},${h})`, 'meanRGBdist:', (sum / n / 3).toFixed(2), 'max:', maxd);
