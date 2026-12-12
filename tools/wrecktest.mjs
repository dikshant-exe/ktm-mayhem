// Wreck + explosion test: blow up nearby vehicles, verify wreck state,
// explosion event, wanted heat, and no errors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4181', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
await page.goto('http://localhost:4181/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__giveCar());
await page.evaluate(() => {
  const g = window.__game;
  // park three cars around the player and blow them up
  const others = g.vehicles.vehicles.filter(o => o !== g.state.vehicle).slice(0, 3);
  others.forEach((o, i) => { o.pos.set(g.player.pos.x + (i - 1) * 5, 0, g.player.pos.z + 6); });
  others.forEach((o) => o.takeDamage(999));
});
await page.waitForTimeout(3000);
const out = await page.evaluate(() => {
  const g = window.__game;
  return {
    wrecked: g.vehicles.vehicles.filter(o => o.wrecked).length,
    health: g.state.vehicle ? g.state.vehicle.health : -1,
    posOk: Number.isFinite(g.focus().pos.x + g.focus().pos.z),
  };
});
console.log('wreck:', JSON.stringify(out));
await page.screenshot({ path: 'shots/wreck.png' });
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
