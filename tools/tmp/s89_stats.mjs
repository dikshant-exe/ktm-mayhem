// s89: region stats for boxes across shots. Usage:
// node tools/tmp/s89_stats.mjs <file> <label:x,y,w,h> ...
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const png = PNG.sync.read(readFileSync(file));
for (const spec of process.argv.slice(3)) {
  const parts = spec.split(/[,:]/);
  const [label, x, y, w, h] = parts;
  const X = +x, Y = +y, W = +w, H = +h;
  let n = 0, sr = 0, sg = 0, sb = 0, sr2 = 0;
  const lums = [];
  for (let j = Y; j < Y + H; j++) for (let i = X; i < X + W; i++) {
    const k = (j * png.width + i) * 4;
    const r = png.data[k], g = png.data[k + 1], b = png.data[k + 2];
    sr += r; sg += g; sb += b; n++;
    sr2 += r * r;
    lums.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  const mr = sr / n, sd = Math.sqrt(sr2 / n - mr * mr);
  const ml = lums.reduce((a, b) => a + b, 0) / n;
  const sdl = Math.sqrt(lums.reduce((a, b) => a + (b - ml) * (b - ml), 0) / n);
  console.log(`${label}  lum ${ml.toFixed(1)}/${sdl.toFixed(1)}  rgb(${(sr / n).toFixed(0)},${(sg / n).toFixed(0)},${(sb / n).toFixed(0)})`);
}
