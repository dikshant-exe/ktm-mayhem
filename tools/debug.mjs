// Police chase test: enter a car, commit a crime, verify pursuit works.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:4174/', { waitUntil: 'load' });
page.on('console', (m) => { if (m.text().includes('tick error')) console.log('TICKERR:', m.text().slice(0, 300)); });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);

const setup = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  g.player.pos.set(v.pos.x + 1.5, 0, v.pos.z);
  window.__car = g.vehicles.nearest(g.player.pos, 3.2);
  return { kind: window.__car?.kind };
});
console.log('setup:', JSON.stringify(setup));
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);

// Commit a crime and raise wanted directly for the test
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(1500);
const chase = await page.evaluate(() => {
  const g = window.__game;
  return {
    stars: g.police.stars,
    cruisers: g.police.cruisers.length,
    dist: g.police.cruisers[0] ? +g.police.cruisers[0].pos.distanceTo(g.focus().pos).toFixed(1) : null,
    cruiserSpeed: g.police.cruisers[0] ? +g.police.cruisers[0].speed.toFixed(1) : null,
  };
});
console.log('chase:', JSON.stringify(chase));
await page.keyboard.down('KeyW');
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/police.png' });
const after = await page.evaluate(() => {
  const g = window.__game;
  return {
    stars: g.police.stars,
    cruisers: g.police.cruisers.length,
    dist: g.police.cruisers[0] ? +g.police.cruisers[0].pos.distanceTo(g.focus().pos).toFixed(1) : null,
    cruiserSpeed: g.police.cruisers[0] ? +g.police.cruisers[0].speed.toFixed(1) : null,
    mySpeed: g.state.vehicle ? +g.state.vehicle.speed.toFixed(1) : null,
    posFinite: Number.isFinite(g.focus().pos.x + g.focus().pos.z),
  };
});
console.log('after chase:', JSON.stringify(after));
await browser.close();
server.kill();
process.exit(0);
