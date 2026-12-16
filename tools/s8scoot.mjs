// Scooter GLB survey: player scooter from rear, side, and 3/4 front.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);

// Parked scooter survey: stand behind / beside / in front of a parked one.
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  if (!v) return;
  const pos = v.pos, h = v.heading;
  const fx = Math.sin(h), fz = Math.cos(h);
  g.player.pos.set(pos.x - fx * 4, 0, pos.z - fz * 4);
  g.player.heading = h;
});
await page.waitForTimeout(1400);
await page.screenshot({ path: 'shots/s8scoot_rear.png' });
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  const pos = v.pos, h = v.heading;
  const sx = Math.cos(h), sz = -Math.sin(h);
  g.player.pos.set(pos.x + sx * 4.2, 0, pos.z + sz * 4.2);
  g.player.heading = h + Math.PI / 2;
});
await page.waitForTimeout(1400);
await page.screenshot({ path: 'shots/s8scoot_side.png' });
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  const pos = v.pos, h = v.heading;
  g.player.pos.set(pos.x + Math.sin(h + 2.4) * 4.2, 0, pos.z + Math.cos(h + 2.4) * 4.2);
  g.player.heading = h + 2.4 + Math.PI;
});
await page.waitForTimeout(1400);
await page.screenshot({ path: 'shots/s8scoot_front.png' });
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close();
server.kill();
process.exit(0);
