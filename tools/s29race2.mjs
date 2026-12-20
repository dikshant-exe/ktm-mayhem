// s29 probe 2: trace rival heading/pos during manual race steps
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4232', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4232/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const g = window.__game;
  g.races.state = 'racing';
  g.races.countdown = 0;
  g.races.myTime = 8;
  g.races.cpIdx = 0;
  g.races._spawnRivals();
  const f = g.focus().pos;
  const hist = [];
  const r0 = g.races.rivals[0];
  hist.push({ t: 0, x: +r0.pos.x.toFixed(1), z: +r0.pos.z.toFixed(1), h: +r0.heading.toFixed(2), vel: +r0.vel.length().toFixed(1) });
  for (let i = 1; i <= 260; i++) {
    g.races.update(0.05, f, false);
    if (i % 20 === 0) hist.push({ t: i, x: +r0.pos.x.toFixed(1), z: +r0.pos.z.toFixed(1), h: +r0.heading.toFixed(2), vel: +r0.vel.length().toFixed(1) });
  }
  return { spawnH: g.races.rivals.map(x => +x.heading.toFixed(2)), hist, obstacles: g.races.obstacles };
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); server.kill(); process.exit(0);
