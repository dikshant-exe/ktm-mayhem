// s25 probe f: find grey box w/ red roof — enumerate scene meshes with plain
// grey materials sized 3-8m, list candidates w/ world positions.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4221', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4221/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1200);
const cands = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const grey = mats.filter(m => m && m.color && !m.map &&
      (() => { const c = m.color; const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); return mx > 0.4 && mx < 0.75 && (mx - mn) < 0.06; })());
    if (!grey.length) return;
    o.updateWorldMatrix(true, false);
    const box = new g.THREE.Box3().setFromObject(o);
    const size = box.getSize(new g.THREE.Vector3());
    if (size.x < 2.5 || size.x > 9 || size.y < 2 || size.y > 7) return;
    out.push({
      name: o.name || '(anon)', parent: o.parent && o.parent.name || '',
      x: (box.min.x + box.max.x) / 2 | 0, z: (box.min.z + box.max.z) / 2 | 0,
      w: +size.x.toFixed(1), h: +size.y.toFixed(1), d: +size.z.toFixed(1),
      col: '#' + grey[0].color.getHexString(),
    });
  });
  return out.slice(0, 30);
});
console.log(JSON.stringify(cands, null, 1));
await browser.close(); server.kill(); process.exit(0);
