// s102: classify red-terracotta vs pale-white pixel share in the A/B shots.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const names = process.argv.slice(2);
for (const n of names) {
  const png = PNG.sync.read(readFileSync(`shots/${n}.png`));
  let red = 0, pale = 0, tan = 0, other = 0, tot = 0, rs = 0, gs = 0, bs = 0;
  for (let y = 0; y < png.height; y += 2) {
    for (let x = 0; x < png.width; x += 2) {
      const i = (y * png.width + x) * 4;
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      tot++; rs += r; gs += g; bs += b;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (r > g + 12 && r > b + 28 && r > 70) red++;
      else if (mn > 105 && mx - mn < 30) pale++;
      else if (r > g && g > b && mx - mn < 45) tan++;
      else other++;
    }
  }
  const pc = (v) => ((v / tot) * 100).toFixed(1).padStart(5) + '%';
  console.log(
    n.padEnd(28),
    'red', pc(red), 'pale', pc(pale), 'tan', pc(tan), 'other', pc(other),
    'mean', `${(rs / tot) | 0},${(gs / tot) | 0},${(bs / tot) | 0}`);
}
