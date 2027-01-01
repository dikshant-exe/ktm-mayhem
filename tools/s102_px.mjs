// s102o: sample exact pixel RGB + hue histogram inside a white rect window.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const png = PNG.sync.read(readFileSync('shots/s102own_base.png'));
const [x0, y0, x1, y1] = [560, 370, 640, 430];
let n = 0, rs = 0, gs = 0, bs = 0;
const samples = [];
for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) {
  const i = (y * png.width + x) * 4;
  const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
  rs += r; gs += g; bs += b; n++;
  if (samples.length < 12) samples.push(`${r},${g},${b}`);
}
console.log('window mean:', (rs / n) | 0, (gs / n) | 0, (bs / n) | 0);
console.log(samples.join('  '));
