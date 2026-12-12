import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4199', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4199/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const g = window.__game;
  // biggest root group
  let big = null, bn = 0;
  for (const c of g.scene.children) {
    let n = 0; c.traverse(o => { if (o.isMesh) n++; });
    if (n > bn) { bn = n; big = c; }
  }
  const byMat = new Map();
  big.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    const key = m.uuid;
    let e = byMat.get(key);
    if (!e) {
      const map = m.map;
      e = { n: 0, tris: 0, type: m.type, transparent: !!m.transparent, mapSize: map ? (map.image ? map.image.width + 'x' + map.image.height : 'loading') : null, sample: o.geometry.type, names: new Set() };
      byMat.set(key, e);
    }
    e.n++;
    const idx = o.geometry.index;
    e.tris += (idx ? idx.count : o.geometry.attributes.position.count) / 3;
    if (e.names.size < 5) e.names.add(o.name || o.geometry.type);
  });
  return [...byMat.entries()].map(([k, v]) => ({ ...v, names: [...v.names] })).sort((a, b) => b.n - a.n).slice(0, 25);
});
for (const r of out) console.log(JSON.stringify(r));
await browser.close(); server.kill(); process.exit(0);
