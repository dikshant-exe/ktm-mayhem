// s88: per-pixel attribution — where do ridgeonly and noridge AGREE (a third
// mesh owns the pixel: ground plane / sky) vs differ (ridge owns it)?
import { PNG } from 'pngjs';
import fs from 'node:fs';
const a = PNG.sync.read(fs.readFileSync('shots/s88hide_ridgeonly.png'));
const b = PNG.sync.read(fs.readFileSync('shots/s88hide_noridge.png'));
const c = PNG.sync.read(fs.readFileSync('shots/s88iso_redprobe.png')); // current shader, same cam
// sample rows 380..660 step 20, cols 100..1180 step 60
let rows = [];
for (let y = 380; y <= 660; y += 20) {
  let row = `y=${y} `;
  for (let x = 100; x <= 1180; x += 108) {
    const i = (y * a.width + x) * 4;
    const dr = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i+1] - b.data[i+1]) + Math.abs(a.data[i+2] - b.data[i+2]);
    const tag = dr < 20 ? 'G' : 'R'; // G = ground/sky owns (ridge absent), R = ridge owns
    row += `${tag}${String(Math.round(c.data[i]))},`;
  }
  rows.push(row);
}
console.log(rows.join('\n'));
