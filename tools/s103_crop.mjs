// crop + upscale regions of shots for close judgment
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , src, x, y, w, h, scale, out] = process.argv;
const png = PNG.sync.read(readFileSync(src));
const sx = +x, sy = +y, sw = +w, sh = +h, k = +scale;
const dst = new PNG({ width: sw * k, height: sh * k });
for (let dy = 0; dy < sh * k; dy++) {
  for (let dx = 0; dx < sw * k; dx++) {
    const fx = sx + Math.floor(dx / k), fy = sy + Math.floor(dy / k);
    const si = (fy * png.width + fx) * 4, di = (dy * dst.width + dx) * 4;
    dst.data[di] = png.data[si]; dst.data[di + 1] = png.data[si + 1]; dst.data[di + 2] = png.data[si + 2]; dst.data[di + 3] = 255;
  }
}
writeFileSync(out, PNG.sync.write(dst));
console.log('wrote', out);
