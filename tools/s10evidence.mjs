// Session-10 evidence batch: harsh-judgment pass over scenes not judged
// recently — police chase (day+night w/ roadblock), explosion, race gate,
// cows close-up, stupa close-up, dawn street, rain at night, on-foot crowd.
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

async function snap(name, url, place, waitMs = 2800) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1. POLICE CHASE, DAY: on the scooter at speed down the main road, 5 stars.
//    Cruisers should be swarming behind.
await snap('s10_chase_day', '?time=0.5', () => {
  const g = window.__game;
  g.player.pos.set(1.5, 0, -30);
  g.player.heading = 0;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  v.pos.set(1.5, 0, -31.5);
  v.mesh.position.copy(v.pos);
  window.__giveCar();
  g.police.addCrime(5);
  g.__carry = setInterval(() => {
    const pv = g.state.vehicle;
    if (!pv) { clearInterval(g.__carry); return; }
    pv.pos.z -= 2.2;
    pv.speed = 13;
  }, 120);
}, 6500);

// 2. CHASE NIGHT with 4 stars -> nakabandi roadblock should appear ahead.
await snap('s10_roadblock_night', '?time=0.93', () => {
  const g = window.__game;
  g.player.pos.set(1.5, 0, 30);
  g.player.heading = Math.PI;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  v.pos.set(1.5, 0, 28.5);
  v.mesh.position.copy(v.pos);
  window.__giveCar();
  g.police.addCrime(4.4);
  g.__carry = setInterval(() => {
    const pv = g.state.vehicle;
    if (!pv) { clearInterval(g.__carry); return; }
    pv.pos.z += 2.2;
    pv.speed = 13;
  }, 120);
}, 7000);

// 3. EXPLOSION daylight: blow a traffic car at the crossroads, watch the
//    fireball + smoke from across the intersection.
await snap('s10_boom', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: -14, y: 0, z: 1.5 }, Math.PI / 2);
  const car = g.vehicles.vehicles.find((x) => x.kind !== 'scooter' && x.mode !== 'parked') ||
              g.vehicles.vehicles.find((x) => x.kind !== 'scooter');
  if (car) { car.pos.set(-20, 0, 1.5); car.mesh.position.copy(car.pos); g.explosions.explode(car.pos, 1); }
}, 1600);

// 4. RACE GATE: stand before the start gate at day.
await snap('s10_racegate', '?time=0.5', () => {
  const g = window.__game;
  const ring = g.races.ring;
  const p = new (Object.getPrototypeOf(ring.position).constructor)();
  p.copy(ring.position);
  g.player.placeAt({ x: p.x, y: 0, z: p.z + 14 }, 0);
}, 2000);

// 5. COWS CLOSE-UP: stand next to a cow on the road.
await snap('s10_cow', '?time=0.5', () => {
  const g = window.__game;
  const c = g.cows.cows ? g.cows.cows[0] : (g.cows.list ? g.cows.list[0] : null);
  if (!c) return;
  g.player.placeAt({ x: c.pos.x + 4.5, y: 0, z: c.pos.z + 2 }, Math.atan2(c.pos.x - (c.pos.x + 4.5), c.pos.z - (c.pos.z + 2)));
}, 1800);

// 6. STUPA CLOSE-UP day: from the plaza edge looking at the dome.
await snap('s10_stupa', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 14, y: 0, z: 14 }, Math.PI * 1.25);
}, 2000);

// 7. DAWN STREET: central Thamel at sunrise.
await snap('s10_dawn', '?time=0.27', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -23 }, 0);
}, 2800);

// 8. RAIN AT NIGHT: monsoon + dark. Streaks additive-pale, wet roads, lamps.
await snap('s10_rain_night', '?time=0.97&rain=1', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -23 }, 0);
}, 3200);

// 9. ON-FOOT CROWD: eye level in the bazaar at noon.
await snap('s10_crowd', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -18 }, 0);
}, 2800);

try { await page.evaluate(() => clearInterval(window.__carry)); } catch {}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
