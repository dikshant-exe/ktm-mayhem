// Scan the scene for flat materials in the mustard hue band + their mesh count.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2200);
const out = await page.evaluate(() => {
  const g = window.__game;
  const found = {};
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m.color || m.map) continue;
      const c = m.color;
      const h = {};
      c.getHSL(h);
      // mustard: hue ~0.11-0.16, sat 0.35-0.75, mid lightness
      if (h.h > 0.09 && h.h < 0.17 && h.s > 0.3 && h.s < 0.8 && h.l > 0.25 && h.l < 0.7) {
        const key = '#' + c.getHexString() + ' geo:' + (o.geometry?.type || '?');
        found[key] = (found[key] || 0) + 1;
      }
    }
  });
  return found;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
