// crop a rect from a png for close inspection
import { PNG } from 'pngjs';
import fs from 'node:fs';
const [,, inp, outp, x, y, w, h, scale=2] = process.argv;
const png = PNG.sync.read(fs.readFileSync(inp));
const X=+x, Y=+y, W=+w, H=+h, S=+scale;
const out = new PNG({ width: W*S, height: H*S });
for (let j = 0; j < H*S; j++) for (let i = 0; i < W*S; i++) {
  const si = ((Y + (j/S|0)) * png.width + (X + (i/S|0))) * 4;
  const di = (j * out.width + i) * 4;
  for (let k = 0; k < 3; k++) out.data[di+k] = png.data[si+k];
  out.data[di+3] = 255;
}
fs.writeFileSync(outp, PNG.sync.write(out));
console.log('wrote', outp);
