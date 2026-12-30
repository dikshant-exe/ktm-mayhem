// s89: crop+2x upscale a box from a shot for close judgment.
// Usage: node tools/tmp/s89_crop.mjs <in.png> <out.png> <x> <y> <w> <h>
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';

const [inp, outp, x, y, w, h] = process.argv.slice(2);
const src = PNG.sync.read(readFileSync(inp));
const X = +x, Y = +y, W = +w, H = +h;
const dst = new PNG({ width: W * 2, height: H * 2 });
for (let j = 0; j < H * 2; j++) {
  for (let i = 0; i < W * 2; i++) {
    const sx = X + (i >> 1), sy = Y + (j >> 1);
    const si = (sy * src.width + sx) * 4, di = (j * W * 2 + i) * 4;
    dst.data[di] = src.data[si]; dst.data[di + 1] = src.data[si + 1];
    dst.data[di + 2] = src.data[si + 2]; dst.data[di + 3] = 255;
  }
}
writeFileSync(outp, PNG.sync.write(dst));
console.log('wrote', outp);
