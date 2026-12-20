// s35d: world-space-area census per paint cell (calibration for the trim band)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4274;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const V = window.__game.THREE.Vector3;
  const res = {};
  for (const [name, t] of Object.entries(A.cars)) {
    const cells = {};
    let ymin = 1e9, ymax = -1e9;
    t.updateMatrixWorld(true);
    t.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.uv || !o.geometry.attributes.position) return;
      if (o.name && o.name.startsWith('wheel-')) return;
      const uvA = o.geometry.attributes.uv, posA = o.geometry.attributes.position;
      const idx = o.geometry.index;
      const tris = idx ? idx.count / 3 : uvA.count / 3;
      for (let f = 0; f < tris; f++) {
        const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
        const u = (uvA.getX(a) + uvA.getX(b) + uvA.getX(c)) / 3;
        const v = (uvA.getY(a) + uvA.getY(b) + uvA.getY(c)) / 3;
        const key = Math.min(15, Math.max(0, Math.floor(u * 16))) + ',' + Math.min(15, Math.max(0, Math.floor(v * 16)));
        const m = o.matrixWorld;
        const p = [a, b, c].map(i => new V().fromBufferAttribute(posA, i).applyMatrix4(m));
        const area = new V().subVectors(p[1], p[0]).cross(new V().subVectors(p[2], p[0])).length() * 0.5;
        const e = cells[key] || (cells[key] = { w: 0, y: 0 });
        e.w += area; e.y += ((p[0].y + p[1].y + p[2].y) / 3) * area;
        ymin = Math.min(ymin, p[0].y, p[1].y, p[2].y); ymax = Math.max(ymax, p[0].y, p[1].y, p[2].y);
      }
    });
    const paintSet = new Set(A.carSkins[name].paint);
    const span = ymax - ymin;
    const rows = [];
    for (const [k, e] of Object.entries(cells)) {
      if (!paintSet.has(k)) continue;
      rows.push(`${k}:${((e.y / e.w - ymin) / span).toFixed(2)}`);
    }
    res[name] = rows.join(' ');
  }
  return res;
});
for (const [n, r] of Object.entries(out)) console.log(n, '=>', r);
await browser.close(); server.kill(); process.exit(0);
