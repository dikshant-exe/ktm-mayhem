// Canyon shot: teleport onto a road inside the Thamel district, drive, snap.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1200);

// Jack the scooter first, then teleport onto a road facing north
await page.keyboard.press('KeyE');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  if (!g.state.driving || !g.state.vehicle) return;
  g.state.vehicle.pos.set(0, 0, 20);
  g.state.vehicle.heading = Math.PI; // face -Z
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(0, 0, 20);
});
await page.waitForTimeout(600);
await page.screenshot({ path: 'shots/canyon_foot.png' });
await page.keyboard.down('KeyW');
await page.waitForTimeout(5000);
await page.screenshot({ path: 'shots/canyon_drive.png' });
await page.keyboard.up('KeyW');
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
