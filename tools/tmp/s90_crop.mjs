// s90: 2x crop of the right giant (the aerial cam's biggest satin cone)
// across the iso variants, stacked side by side for direct comparison.
import { PNG } from 'pngjs';
import fs from 'node:fs';

const names = process.argv.slice(2).length ? process.argv.slice(2)
  : ['base', 'no_gully', 'no_couloir', 'no_butt', 'no_rockrib', 'no_strat', 'no_allstreaks'];
const L = 690, T = 40, W = 420, H = 320; // right giant region
const crops = names.map((n) => {
  const png = PNG.sync.read(fs.readFileSync(`shots/s90iso_${n}.png`));
  const out = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const si = ((T + y) * png.width + (L + x)) * 4;
    const di = (y * W + x) * 4;
    out.data[di] = png.data[si]; out.data[di + 1] = png.data[si + 1];
    out.data[di + 2] = png.data[si + 2]; out.data[di + 3] = 255;
  }
  return { n, out };
});
// stack horizontally with 8px separators
const sep = 8;
const total = new PNG({ width: crops.length * (W + sep) + sep, height: H + 2 * sep });
total.data.fill(255);
crops.forEach((c, i) => {
  const ox = sep + i * (W + sep), oy = sep;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const di = ((oy + y) * total.width + ox + x) * 4;
    const si = (y * W + x) * 4;
    total.data[di] = c.out.data[si]; total.data[di + 1] = c.out.data[si + 1];
    total.data[di + 2] = c.out.data[si + 2]; total.data[di + 3] = 255;
  }
});
fs.writeFileSync('shots/s90_crop_streaks.png', PNG.sync.write(total));
console.log('wrote shots/s90_crop_streaks.png:', crops.map(c => c.n).join(' | '));
