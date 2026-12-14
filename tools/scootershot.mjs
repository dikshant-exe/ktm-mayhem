// Close-up scooter survey: teleport next to a parked scooter, snap rear view.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);

// Place the camera-like player behind a parked scooter: exit any vehicle,
// then move the player 4m behind a parked scooter's tail.
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode !== 'player');
  if (!v) return;
  const pos = v.pos, h = v.heading;
  // behind = -forward
  const fx = Math.sin(h), fz = Math.cos(h);
  g.player.pos.set(pos.x - fx * 3.2, 0, pos.z - fz * 3.2);
  g.player.heading = h; // look toward the scooter
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/scooter_rear.png' });
// side view
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode !== 'player');
  if (!v) return;
  const pos = v.pos, h = v.heading;
  const sx = Math.cos(h), sz = -Math.sin(h);
  g.player.pos.set(pos.x + sx * 3.4, 0, pos.z + sz * 3.4);
  g.player.heading = h + Math.PI / 2;
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/scooter_side.png' });
await browser.close();
server.kill();
process.exit(0);
