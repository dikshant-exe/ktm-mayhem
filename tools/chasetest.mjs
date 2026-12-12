// Long-window pursuit test: crime at 3 stars, drive away fast for 12s,
// check cruisers close the distance instead of orbiting.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4179/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
console.log('entered:', await page.evaluate(() => window.__giveCar()));
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(2000);
const samples = [];
for (let i = 0; i < 6; i++) {
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2000);
  const s = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers[0];
    return {
      t: 0,
      dist: c ? +c.pos.distanceTo(g.focus().pos).toFixed(1) : null,
      cSpeed: c ? +c.speed.toFixed(1) : null,
      mySpeed: g.state.vehicle ? +g.state.vehicle.speed.toFixed(1) : null,
    };
  });
  samples.push(s);
}
console.log(JSON.stringify(samples));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
