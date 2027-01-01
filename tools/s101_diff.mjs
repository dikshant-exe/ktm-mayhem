// s101: pixel-diff the high-pose A/B frames to localize each layer's
// visible footprint (where does hiding 'outer'/'ridge' change pixels?).
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const load = (f) => PNG.sync.read(readFileSync(`shots/${f}.png`));
const base = load('s101_high');
const others = ['s101_high_no_outer', 's101_high_no_ridge', 's101_high_no_macro', 's101_high_no_inst'];
for (const f of others) {
  const img = load(f);
  // bounding box of differing pixels + count + a coarse ring histogram
  let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
  for (let y = 0; y < base.height; y++) {
    for (let x = 0; x < base.width; x++) {
      const i = (y * base.width + x) * 4;
      const d = Math.abs(base.data[i] - img.data[i]) + Math.abs(base.data[i + 1] - img.data[i + 1]) + Math.abs(base.data[i + 2] - img.data[i + 2]);
      if (d > 24) { n++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    }
  }
  // center of city (0,0) projects where? cam (170,520,170) -> (200,0,200): world origin sits below-center.
  // Print diff bbox in frame + fraction.
  console.log(f, 'diffpx', n, 'bbox', [minx, miny, maxx, maxy].join(','));
}
