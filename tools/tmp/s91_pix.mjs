// s91: region pixel stats for the black-wall area of street_day_south.
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const regions = process.argv[3] ? JSON.parse(process.argv[3])
  : { black: [10, 200, 240, 680], brick: [0, 0, 130, 330], pillar: [300, 300, 380, 500],
      creamRef: [950, 100, 1150, 300] };
const png = PNG.sync.read(readFileSync(file));
function stats(name, [x0, y0, x1, y1]) {
  let r = 0, g = 0, b = 0, n = 0, mn = 255, mx = 0;
  for (let y = y0; y < Math.min(y1, png.height); y++)
    for (let x = x0; x < Math.min(x1, png.width); x++) {
      const i = (png.width * y + x) << 2;
      const l = (png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11) | 0;
      r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; n++;
      mn = Math.min(mn, l); mx = Math.max(mx, l);
    }
  console.log(name, 'mean', (r / n).toFixed(1), (g / n).toFixed(1), (b / n).toFixed(1), 'lum', (luma(r, g, b, n)).toFixed(1), 'minmax', mn, mx);
}
function luma(r, g, b, n) { return (r * 0.3 + g * 0.59 + b * 0.11) / n; }
for (const [k, v] of Object.entries(regions)) stats(k, v);
