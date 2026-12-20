import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4240', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4240/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  let frames = 0;
  const count = () => { frames++; if (frames < 500) requestAnimationFrame(count); };
  requestAnimationFrame(count);
  g.fireworks.celebrate(g.focus().pos);
  const t0 = performance.now();
  const log = [];
  const iv = setInterval(() => {
    log.push({
      t: Math.round(performance.now() - t0),
      rockets: g.fireworks.rockets.length,
      bursts: g.fireworks.bursts.length,
      frames,
      p: [Math.round(g.player.pos.x), Math.round(g.player.pos.z)],
    });
    if (log.length >= 6) { clearInterval(iv); res(log); }
  }, 700);
  }));
console.log(JSON.stringify(r));
await browser.close(); server.kill(); process.exit(0);
