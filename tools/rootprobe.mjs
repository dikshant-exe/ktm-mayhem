import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4205', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4205/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const groups = {};
  // classify ALL meshes by their nearest named ancestor OR their material signature
  g.scene.traverse(o => {
    if (!o.isMesh && !o.isSprite && !o.isPoints && !o.isLine) return;
    let named = 'root';
    let p = o.parent;
    while (p) { if (p.name) { named = p.name; break; } p = p.parent; }
    const key = o.isSkinnedMesh ? 'skinned:' + named : o.isSprite ? 'sprite:' + named : o.isPoints ? 'points:' + named : o.isLine ? 'line:' + named : 'mesh:' + named;
    groups[key] = (groups[key] || 0) + 1;
  });
  return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 40);
});
for (const [k, n] of out) console.log(n, k);
await browser.close(); server.kill(); process.exit(0);
