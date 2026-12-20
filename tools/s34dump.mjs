// s34e: dump the live car material's map canvas + source atlas to PNGs.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4254;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const dump = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  const paint = v.mesh.userData.paint;
  const toDataURL = (c) => c.toDataURL('image/png');
  const out = { name: v.mesh.userData.carName };
  out.skinTex = paint.map && paint.map.image ? toDataURL(paint.map.image) : null;
  out.srcTex = A._carMap ? toDataURL(A._carMap.canvas) : null;
  out.mapSize = paint.map ? [paint.map.image.width, paint.map.image.height] : null;
  out.mapFlipY = paint.map ? paint.map.flipY : null;
  out.mapRepeat = paint.map ? [paint.map.repeat.x, paint.map.repeat.y] : null;
  out.mapOffset = paint.map ? [paint.map.offset.x, paint.map.offset.y] : null;
  // UV census of the merged body: how many faces span >0.3
  let spans = { small: 0, big: 0 };
  v.mesh.traverse(o => {
    if (!o.isMesh || o.name !== 'merged-body' || !o.geometry.attributes.uv) return;
    const uv = o.geometry.attributes.uv;
    for (let f = 0; f < uv.count / 3; f++) {
      const us = [uv.getX(f*3), uv.getX(f*3+1), uv.getX(f*3+2)];
      const vs = [uv.getY(f*3), uv.getY(f*3+1), uv.getY(f*3+2)];
      const su = Math.max(...us) - Math.min(...us), sv = Math.max(...vs) - Math.min(...vs);
      if (su <= 0.3 && sv <= 0.3) spans.small++; else spans.big++;
    }
  });
  out.uvSpans = spans;
  return out;
});
writeFileSync('shots/s34_skin.png', Buffer.from(dump.skinTex.split(',')[1], 'base64'));
writeFileSync('shots/s34_src.png', Buffer.from(dump.srcTex.split(',')[1], 'base64'));
console.log(JSON.stringify(dump, (k, v) => k === 'skinTex' || k === 'srcTex' ? (v ? v.slice(0, 30) + '...' : v) : v, 1));
await browser.close();
server.kill();
process.exit(0);
