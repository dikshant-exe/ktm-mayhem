import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4239', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4239/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(async () => {
  const g = window.__game;
  const kind = window.__giveCar();
  g.police.addCrime(3);
  const t0 = performance.now();
  const log = [];
  while (performance.now() - t0 < 8000) {
    await new Promise(r2 => setTimeout(r2, 1000));
    const spd = g.state.vehicle ? +g.state.vehicle.speed.toFixed(1) : -1;
    log.push({ t: Math.round((performance.now() - t0) / 1000), wanted: +g.police.wanted.toFixed(2), cruisers: g.police.cruisers.length, driving: g.state.driving, speed: spd, paused: !!g.state.paused });
  }
  return { kind, log };
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); server.kill(); process.exit(0);
