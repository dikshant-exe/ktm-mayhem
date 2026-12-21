import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4315;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const bay = g.shops.shops[0].world;
  const near = g.city.obstacles
    .filter(o => Math.abs(o.x - bay.x) < 8 && Math.abs(o.z - bay.z) < 8)
    .map(o => ({ x: o.x, z: o.z, hw: o.hw, hz: o.hz }));
  // does collideCircle fire at the bay centre for a scooter-sized radius?
  const { collideCircle } = window.__cityModule || {};
  return { bay, near };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);
