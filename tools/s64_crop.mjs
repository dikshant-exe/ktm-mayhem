import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
const [,, src, out, x, y, w, h, scale] = process.argv;
const png = PNG.sync.read(readFileSync(src));
const sx = Math.max(0, Math.min(png.width - 1, +x)), sy = Math.max(0, Math.min(png.height - 1, +y));
const cw = Math.min(+w, png.width - sx), ch = Math.min(+h, png.height - sy);
const S = +scale || 1;
const o = new PNG({ width: cw * S, height: ch * S });
for (let yy = 0; yy < ch * S; yy++) for (let xx = 0; xx < cw * S; xx++) {
  const xi = sx + Math.floor(xx / S), yi = sy + Math.floor(yy / S);
  const si = (yi * png.width + xi) * 4, di = (yy * cw * S + xx) * 4;
  o.data[di] = png.data[si]; o.data[di+1] = png.data[si+1]; o.data[di+2] = png.data[si+2]; o.data[di+3] = 255;
}
writeFileSync(out, PNG.sync.write(o));
console.log(out, cw*S, 'x', ch*S);
