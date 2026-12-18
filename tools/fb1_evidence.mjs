// Final-boss judgment pass: close-ups of the weak elements seen in fresh_1/2 —
// stupa dome material, plaza emptiness/tiling, facade streaking, night street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, url, place, waitMs = 2500) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1. Stupa close-up from the south edge of the plaza, on foot
await snap('fb1_stupa', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 36 }, Math.PI);
}, 2200);

// 2. Stupa side profile from the west, half distance
await snap('fb1_stupa_side', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 12, y: 0, z: 23 }, Math.PI / 2);
}, 2200);

// 3. Narrow Thamel street, street level, day
await snap('fb1_thamel_day', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -34 }, 0);
}, 2200);

// 4. Same street at night
await snap('fb1_thamel_night', '/?time=0.93', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -34 }, 0);
}, 2200);

// 5. Facade close-up — tall block wall from the road
await snap('fb1_facade', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: -60 }, 0);
}, 2200);

// 6. Aerial of the plaza to judge emptiness/tiling
await snap('fb1_plaza_aerial', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 50 }, Math.PI);
  const cam = g.camera || g.cam;
  window.__aerial = true;
}, 300);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
