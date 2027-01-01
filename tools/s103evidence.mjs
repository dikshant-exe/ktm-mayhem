// Session-103 evidence batch: scenes not recently judged — police chase day
// and night, race mid-run with rivals, on-foot crowd, shop drive-in, tempo
// parade mid-procession, generic-block residential street level, HUD close.
// Harness rules: road-centre coords only; pose along a lane, never
// line-to-target; IIFE bodies in page.evaluate.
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
  console.log('shot', name, errors.length ? 'ERRORS SO FAR: ' + errors.join(' | ') : '');
}

// 1. police chase, day: 3 stars, player driving on the central road
await snap('s103a_police_day', '/', () => {
  const g = window.__game;
  window.__giveCar();
  g.state.vehicle.pos.set(0, 0, -60); g.state.vehicle.heading = 0;
  g.police.addCrime(3);
}, 9000);

// 2. police chase, night
await snap('s103b_police_night', '/?time=0.97', () => {
  const g = window.__game;
  window.__giveCar();
  g.state.vehicle.pos.set(0, 0, -60); g.state.vehicle.heading = 0;
  g.police.addCrime(3);
}, 9000);

// 3. race mid-run: force the countdown->racing transition with rivals gridded
await snap('s103c_race', '/', () => {
  const g = window.__game;
  window.__giveCar();
  g.state.vehicle.pos.set(0, 0, -34); g.state.vehicle.heading = 0;
  g.races.state = 'countdown';
  g.races.countdown = 0.3;
  g.races._spawnRivals();
  g.races.cpIdx = 0;
}, 5000);

// 4. on-foot crowd, central street, day
await snap('s103d_crowd', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
}, 1800);

// 5. shop drive-in, day: pose on the road near a shop front
await snap('s103e_shop', '/', () => {
  const g = window.__game;
  const s = g.shops.shops?.[0];
  let px = 4, pz = -60, ph = 0;
  if (s?.world) { px = s.world.x + 5; pz = s.world.z; ph = Math.PI / 2; }
  g.player.placeAt({ x: px, y: 0, z: pz }, ph);
}, 1800);

// 6. tempo parade mid-procession: force a swarm start, shoot from the side
await snap('s103f_parade', '/', () => {
  const g = window.__game;
  g.swarm.timer = 0.01;
}, 12000);

// 7. generic-block residential street level, day (out of the Thamel core)
await snap('s103g_generic', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: 138 }, 0);
}, 1800);

// 8. HUD close: standard gameplay pose on a scooter in traffic, day
await snap('s103h_hud', '/', () => {
  const g = window.__game;
  window.__giveCar();
  g.state.vehicle.pos.set(0, 0, -74); g.state.vehicle.heading = 0;
}, 1800);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(errors.length ? 1 : 0);
