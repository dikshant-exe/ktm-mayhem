// Inspect vehicles near a point: mode, pos, heading — identify pile-ups.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/?time=10.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(4000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cx = 8, cz = -52;
  const near = g.vehicles.vehicles
    .map(v => ({ kind: v.kind, mode: v.mode, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), hdg: +((v.heading || 0) % 6.28).toFixed(2) }))
    .filter(v => Math.abs(v.x - cx) < 30 && Math.abs(v.z - cz) < 30);
  return near;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
