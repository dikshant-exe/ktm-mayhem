// s32: material/mesh census to attribute a draw-call delta.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4253', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:4253/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const mats = new Set(), meshes = new Set();
  g.scene.traverse(o => {
    if (o.isMesh || o.isPoints || o.isLine) {
      meshes.add(o.uuid);
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) if (m) mats.add(m.uuid);
    }
  });
  const stallKids = g.market.groups.map(gr => gr.children.length);
  const stallMeshes = stallKids.reduce((a, b) => a + b, 0);
  const stallMats = new Set();
  for (const gr of g.market.groups) for (const c of gr.children) {
    const ms = Array.isArray(c.material) ? c.material : [c.material];
    for (const m of ms) if (m) stallMats.add(m.uuid);
  }
  return {
    totalMeshes: meshes.size, totalMats: mats.size,
    stalls: g.market.groups.length, stallMeshes, stallKidAvg: (stallMeshes / stallKids.length).toFixed(2),
    stallUniqueMats: stallMats.size,
  };
});
console.log(JSON.stringify(out));
await browser.close();
server.kill();
process.exit(0);
