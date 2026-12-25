import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4425;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const dump = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const real = Math.random;
  const real = Math.random; Math.random = () => { Math.random = real; return 0.1; }; // van (one-shot: uuids need live Math.random)
  const v = window.__spawnKind('micro');
  const grp = v.mesh;
  grp.updateMatrixWorld(true);
  const out = [];
  grp.traverse((o) => {
    if (!o.isMesh) return;
    const wb = new T.Box3().setFromObject(o);
    const sz = wb.getSize(new T.Vector3());
    const c = wb.getCenter(new T.Vector3());
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    out.push({
      pos: [c.x, c.y, c.z].map(n => +n.toFixed(2)),
      size: [sz.x, sz.y, sz.z].map(n => +n.toFixed(2)),
      mat: [...new Set(mats.map(m => m.color ? '#' + m.color.getHexString() : '?'))],
      name: o.name || (o.geometry && o.geometry.userData && o.geometry.userData.bucket) || '',
      vis: o.visible,
    });
  });
  return out;
});
console.log(JSON.stringify(dump));
await browser.close(); server.kill(); process.exit(0);
