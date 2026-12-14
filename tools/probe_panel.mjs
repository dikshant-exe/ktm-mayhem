// Identify the giant louvered street panels: list thin, tall meshes near the
// north road at (0, ~1, 120-140) with their material info.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1200);

const found = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  const v = new g.scene.position.constructor();
  g.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.getWorldPosition(v);
    const p = o.geometry.parameters || {};
    const s = o.scale;
    // thin panel: one axis <=0.5, height (y) >= 2 after scale
    const dims = [
      (p.width || 1) * s.x,
      (p.height || 1) * s.y,
      (p.depth || 0.1) * s.z,
    ];
    const thin = Math.max(...dims) / Math.max(0.001, Math.min(...dims));
    if (dims[1] > 2.2 && Math.min(...dims) < 0.6 && Math.abs(v.x) < 30 && v.z > 100 && v.z < 160) {
      out.push({
        pos: [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)],
        dims: dims.map((d) => +d.toFixed(2)),
        name: o.name || '(none)',
        geo: p.type || o.geometry.type,
        matColor: o.material?.color?.getHexString?.() || null,
        hasMap: !!o.material?.map,
      });
    }
  });
  return out.slice(0, 20);
});
console.log(JSON.stringify(found, null, 1));
await browser.close();
server.kill();
process.exit(0);
