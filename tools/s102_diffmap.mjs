// s102: pixel-diff heatmaps — where do no_roofs / no_kit / no_city change pixels?
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
const load = (f) => PNG.sync.read(readFileSync(`shots/${f}.png`));
const base = load('s102own_base');
const out = new PNG({ width: base.width, height: base.height });
for (let i = 0; i < base.data.length; i += 4) {
  out.data[i] = base.data[i] * 0.45; out.data[i + 1] = base.data[i + 1] * 0.45; out.data[i + 2] = base.data[i + 2] * 0.45; out.data[i + 3] = 255;
}
const colors = { no_roofs: [255, 40, 40], no_kit: [40, 90, 255], no_city: [255, 220, 40] };
for (const [name, [r, g, b]] of Object.entries(colors)) {
  const img = load(`s102own_${name}`);
  let n = 0;
  for (let i = 0; i < base.data.length; i += 4) {
    const d = Math.abs(base.data[i] - img.data[i]) + Math.abs(base.data[i + 1] - img.data[i + 1]) + Math.abs(base.data[i + 2] - img.data[i + 2]);
    if (d > 24) { n++; out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; }
  }
  console.log(name, 'diffpx', n);
}
writeFileSync('shots/s102own_diffmap.png', PNG.sync.write(out));
console.log('wrote shots/s102own_diffmap.png');
