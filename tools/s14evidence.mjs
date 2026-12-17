// Session-14 evidence batch: scenes never or rarely judged — the west +
// corner pagodas (code says boxes+cones), the ON-FOOT PLAYER CHARACTER,
// shopfront/workshop bay close, police cruiser close, micro/van close,
// chai pasal, sunset neon ramp-in, queued intersection, map-edge outskirts.
// Harness rules: road-centre coords only (x/z on multiples of 46, +/- <=5);
// heading: forward = (sin h, 0, cos h) so h=0 faces +z, PI faces -z.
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

// face a target: heading toward (tx,tz) from (px,pz)
const face = (px, pz, tx, tz) => Math.atan2(tx - px, tz - pz);

// 1. WEST pagoda temple landmark at (-69,-69), from the z=-46 road looking north
await snap('s14a_pagoda_west', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: -69, y: 0, z: -50 }, 0);
}, 2000);

// 2. corner pagoda at (-69,69) from the z=46 road looking north(+z)
await snap('s14b_pagoda_corner', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: -69, y: 0, z: 42 }, 0);
}, 2000);

// 3. ON-FOOT PLAYER — chase cam behind the hero, day street
await snap('s14c_onfoot', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, Math.PI);
}, 1800);

// 4. shop workshop bay close — stand on the apron facing the shop
await snap('s14d_bay', '/', () => {
  const g = window.__game;
  const s = g.shops.shops[0];
  const px = s.pos.x, pz = s.pos.z + 8; // apron is +z local of the group
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(s.pos.x - px, s.pos.z - pz));
}, 1800);

// 5. police cruiser close, day — 1.5 stars, pose 6m in front of the first cruiser
await snap('s14e_cruiser', '/', () => {
  const g = window.__game;
  g.police.addCrime(1.5);
}, 3500);

// 6. micro/van parked close — first parked vehicle that is not a scooter
await snap('s14f_microvan', '/', () => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.mode === 'parked' && v.kind !== 'scooter' && v.kind !== 'player')
    || g.vehicles.vehicles.find(v => v.mode === 'parked');
  if (!v) return;
  const h = v.heading ?? 0;
  const px = v.pos.x - Math.sin(h) * 7 - Math.cos(h) * 2.5;
  const pz = v.pos.z - Math.cos(h) * 7 + Math.sin(h) * 2.5;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(v.pos.x - px, v.pos.z - pz));
}, 1800);

// 7. chai pasal at (9,37) from the x=0 road, day
await snap('s14g_chai', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: 37 }, Math.PI / 2);
}, 1800);

// 8. sunset — neon signs ramping on over the central street
await snap('s14h_sunset_neon', '/?time=0.71', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -30 }, 0);
}, 2500);

// 9. queued intersection at (0,0), day — lights + traffic
await snap('s14i_crossroads', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: -3, y: 0, z: -20 }, 0);
}, 2500);

// 10. map-edge outskirts — stand near the north edge facing out (+z edge)
await snap('s14j_outskirts', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: 160 }, Math.PI);
}, 2000);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
