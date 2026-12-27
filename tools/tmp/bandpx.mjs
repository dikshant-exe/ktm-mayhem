import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const png = PNG.sync.read(readFileSync('shots/s79d_noground.png'));
for (const y of [400, 415, 430, 445, 460, 475, 490]) {
  const vals = [];
  for (const x of [300, 640, 980]) {
    const i = (y * 1280 + x) * 4;
    vals.push(`${png.data[i]},${png.data[i+1]},${png.data[i+2]}`);
  }
  console.log(y, vals.join('  '));
}
