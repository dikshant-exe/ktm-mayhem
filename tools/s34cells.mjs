// s34g: which atlas cells does the merged car body actually sample?
// If everything lands on one white cell, that's the white-clay bug.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4257;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const out = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  const hist = {};
  const cars = g.vehicles.vehicles.filter(v => v.kind === 'car').slice(0, 4);
  const res = [];
  for (const v of cars) {
    const cells = {};
    v.mesh.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.uv || o.name.startsWith('wheel')) return;
      const uv = o.geometry.attributes.uv;
      const perFace = v.mesh.userData.carName; // merged body: non-indexed
      for (let f = 0; f < uv.count / 3; f++) {
        const u = (uv.getX(f * 3) + uv.getX(f * 3 + 1) + uv.getX(f * 3 + 2)) / 3;
        const w = (uv.getY(f * 3) + uv.getY(f * 3 + 1) + uv.getY(f * 3 + 2)) / 3;
        const key = Math.min(15, Math.max(0, Math.floor(u * 16))) + ',' + Math.min(15, Math.max(0, Math.floor(w * 16)));
        cells[key] = (cells[key] || 0) + 1;
      }
    });
    res.push({ name: v.mesh.userData.carName, paint: v.mesh.userData.paint.color.getHexString(), cells: Object.entries(cells).sort((a, b) => b[1] - a[1]).slice(0, 12) });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);
