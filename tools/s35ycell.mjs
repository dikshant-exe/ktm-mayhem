// s35c: dump paint cells' normalized mean world Y per car template, to
// calibrate the two-tone trim band (first gate at 0.30 caught nothing).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4272;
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
  const res = {};
  for (const [name, t] of Object.entries(A.cars)) {
    const cellY = {};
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
        const area = 0.5 * Math.abs((uvA.getX(b) - uvA.getX(a)) * (uvA.getY(c) - uvA.getY(a)) - (uvA.getX(c) - uvA.getX(a)) * (uvA.getY(b) - uvA.getY(a)));
        const e = cellY[key] || (cellY[key] = { w: 0, y: 0 });
        const m = o.matrixWorld;
        const y0 = new window.__game.THREE.Vector3().fromBufferAttribute(posA, a).applyMatrix4(m).y;
        const y1 = new window.__game.THREE.Vector3().fromBufferAttribute(posA, b).applyMatrix4(m).y;
        const y2 = new window.__game.THREE.Vector3().fromBufferAttribute(posA, c).applyMatrix4(m).y;
        const cy = (y0 + y1 + y2) / 3;
        e.w += area; e.y += cy * area;
        ymin = Math.min(ymin, y0, y1, y2); ymax = Math.max(ymax, y0, y1, y2);
      }
    });
    const span = ymax - ymin;
    const paint = A.carSkins[name].paint;
    const rows = paint.map(k => {
      const e = cellY[k];
      return e && e.w > 0 ? `${k}:${((e.y / e.w - ymin) / span).toFixed(2)}` : `${k}:?`;
    });
    res[name] = rows.join(' ');
  }
  return res;
});
for (const [n, r] of Object.entries(out)) console.log(n, '=>', r);
await browser.close(); server.kill(); process.exit(0);
