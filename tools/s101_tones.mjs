// s101 pass 4: measure tones. Sample s101t_520 down the vertical centre line
// and report mean RGB per 60px row band, plus the live fog/haze uniform state
// at noon. No server render — pure pixel + uniform dump.
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const png = PNG.sync.read(readFileSync('shots/s101t_520.png'));
const { width, height, data } = png;
const x0 = width >> 1;
for (let y = 100; y < height; y += 60) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let x = x0 - 40; x <= x0 + 40; x++) {
    const i = (y * width + x) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  console.log(`y=${y}`, [r / n, g / n, b / n].map(v => Math.round(v)).join(','));
}
