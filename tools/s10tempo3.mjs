// s10 final: tempo 3/4 verdict shot after rub strips.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(`(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo' && x.mode === 'parked');
  const h = v.heading;
  g.player.placeAt({
    x: v.pos.x - Math.sin(h) * 2.6 - Math.cos(h) * 2.2,
    y: 0,
    z: v.pos.z - Math.cos(h) * 2.6 + Math.sin(h) * 2.2,
  }, h + 0.6);
})()`);
await page.waitForTimeout(2000);
await page.screenshot({ path: 'shots/s10t_final.png' });
console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close(); server.kill(); process.exit(0);
