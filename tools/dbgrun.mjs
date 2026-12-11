import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(2500);
await page.click('#startBtn');
await page.waitForTimeout(1000);
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.nearest(g.player.pos, 99999);
  v.parkAt({ x: -2, y: 0, z: 23, clone: () => ({ x: -2, y: 0, z: 23 }) }, 0);
  g.player.placeAt({ x: -2, z: 23, clone: () => ({ x: -2, z: 23 }) });
});
await page.waitForTimeout(1200);
const dump = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { px: +f.pos.x.toFixed(1), pz: +f.pos.z.toFixed(1), py: +f.pos.y.toFixed(2), driving: g.state.driving };
});
console.log('focus:', JSON.stringify(dump));
await page.screenshot({ path: 'shots/dbg2.png' });
await browser.close(); server.kill(); process.exit(0);
