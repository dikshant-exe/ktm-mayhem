// Region mean/stddev for A/B judgment. Usage: node tools/s84_sd.mjs a.png b.png x y w h
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const [a, b, x, y, w, h] = [process.argv[2], process.argv[3], +(process.argv[4] || 0), +(process.argv[5] || 0), +(process.argv[6] || 200), +(process.argv[7] || 120)];
const stats = (file) => {
  const P = PNG.sync.read(readFileSync(file));
  let sum = [0, 0, 0], sum2 = [0, 0, 0], n = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * 1280 + i) * 4;
    for (let c = 0; c < 3; c++) { const v = P.data[k + c]; sum[c] += v; sum2[c] += v * v; }
    n++;
  }
  const mean = sum.map(s => s / n);
  const sd = Math.sqrt(mean.map((m, c) => sum2[c] / n - m * m).reduce((a, b) => a + b, 0) / 3);
  return { mean: mean.map(v => Math.round(v)), sd: +sd.toFixed(2) };
};
console.log(a, JSON.stringify(stats(a)));
if (b) console.log(b, JSON.stringify(stats(b)));
