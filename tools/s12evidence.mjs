// Session-12 evidence batch: scenes never/rarely judged — on-foot player,
// market stalls close, cows close, explosion/wreck, story dialog, race ring,
// car jacking, night rain. One server run, several snaps.
// Harness rules: road-centre coords only ((4,-18) is the plaza stall trap);
// pose along the target's own lane, never a straight line-to-target.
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

// 1. on-foot player from behind, day, road centre
await snap('s12a_onfoot', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0); // face +Z down the street
}, 1800);

// 2. market stalls from the road (x=0 lane) looking at the plaza edge
await snap('s12b_stalls', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -18 }, Math.PI / 2); // face +X toward plaza
}, 1800);

// 3. nearest cow, posed along its own travel lane 9m back
await snap('s12c_cow', '/', () => {
  const g = window.__game;
  const cows = g.cows.cows || [];
  if (!cows.length) return;
  const c = cows[0];
  const h = c.heading ?? 0;
  g.player.placeAt({ x: c.pos.x - Math.sin(h) * 9, y: 0, z: c.pos.z - Math.cos(h) * 9 }, h);
}, 1800);

// 4. explosion mid-burst: park a traffic car 12m ahead, blow it, snap at ~0.5s
await snap('s12d_explosion', '/', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  g.explosions.explode(other.pos, 1);
}, 600);

// 5. wreck aftermath 4s later (burnt hull on the street)
await snap('s12e_wreck', '/', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  other.takeDamage(999);
}, 4000);

// 6. story dialog overlay at the giver
await snap('s12f_story', '/', () => {
  const g = window.__game;
  g.story._dialogTimer = 0.01;
}, 1500);

// 7. race start ring from the driver's seat, day
await snap('s12g_race', '/', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  // sit 20m south of the start ring on the same road, facing it
  const ring = g.races.startPos || g.races.group?.position;
  if (ring) { me.pos.set(ring.x, 0, ring.z - 20); me.heading = 0; }
  else me.pos.set(0, 0, -46);
}, 1500);

// 8. jack a parked car: on foot beside one, press E, snap the seat swap
await snap('s12h_jack', '/', () => {
  const g = window.__game;
  const parked = g.vehicles.vehicles.find(v => v.mode === 'parked');
  if (!parked) return;
  const h = parked.heading ?? 0;
  g.player.placeAt({ x: parked.pos.x - Math.sin(h) * 2.2, y: 0, z: parked.pos.z - Math.cos(h) * 2.2 }, h);
  g.input.enterPressed = true;
}, 2000);

// 9. night rain close over the street — streaks, puddles, glow
await snap('s12i_rain_night', '/?rain=1&time=0.95', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
}, 2500);

// 10. dawn rain — wet street in warm light (never judged)
await snap('s12j_rain_dawn', '/?rain=1&time=0.3', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, Math.PI / 2);
}, 2500);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
