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
  const bySys = {};
  const add = (k, n = 1) => { bySys[k] = bySys[k] || { meshes: 0, tris: 0 }; bySys[k].meshes += n; };
  g.scene.traverse((o) => {
    if (!o.isMesh && !o.isSprite && !o.isPoints && !o.isLine) return;
    // find first named ancestor
    let p = o.parent, path = [];
    while (p && path.length < 2) { if (p.name) path.push(p.name); p = p.parent; }
    const k = path.join('/') || '(scene-root)';
    add(k);
  });
  return bySys;
});
const entries = Object.entries(out).sort((a, b) => b[1].meshes - a[1].meshes).slice(0, 30);
for (const [k, v] of entries) console.log(v.meshes, k);
await browser.close(); server.kill(); process.exit(0);
