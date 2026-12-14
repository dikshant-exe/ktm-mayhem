// Sky shot: drive out of town facing the mountain ring, snap day + dusk.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const query = process.argv[2] || '';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:4173/${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1200);

// Jack via the built-in test hook (E only reaches 3.2m and can miss)
const kind = await page.evaluate(() => window.__giveCar());
console.log('jacked:', kind);
await page.evaluate(() => {
  const g = window.__game;
  if (!g.state.driving || !g.state.vehicle) return;
  g.state.vehicle.pos.set(0, 0, 170); // near-north end of the centre N-S road
  g.state.vehicle.heading = 0; // face +Z, out of town
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(0, 0, 170);
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(800);
await page.screenshot({ path: `shots/skyring${query ? '_' + query.replace(/[?=&]/g, '-') : ''}_1.png` });
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
await page.keyboard.up('KeyW');
await page.waitForTimeout(500);
await page.screenshot({ path: `shots/skyring${query ? '_' + query.replace(/[?=&]/g, '-') : ''}_2.png` });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
