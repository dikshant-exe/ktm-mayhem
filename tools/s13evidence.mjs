// Session-13 evidence batch: scenes never or rarely judged on their own —
// tempo parade, police chase + nakabandi roadblock, busted overlay, ped close,
// dog close, prayer-flag banner + tree close, full-city aerial, stunt jump.
// Harness rules: road-centre coords only; pose along the target's own lane.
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

// 1. tempo parade mid-run — pose along the convoy's own lane, ahead of the lead
await snap('s13a_parade', '/', () => {
  const g = window.__game;
  g.swarm._spawn();
  const lead = g.swarm.convoy[0];
  const h = lead.heading ?? 0;
  g.player.placeAt({ x: lead.pos.x + Math.sin(h) * 14, y: 0, z: lead.pos.z + Math.cos(h) * 14 }, h + Math.PI);
}, 2200);

// 2. police chase in action, night — 3 stars, cruisers behind us on the street
await snap('s13b_chase_night', '/?time=0.93', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  g.police.addCrime(3.2);
}, 4000);

// 3. nakabandi roadblock at 4+ stars, day — drive toward it
await snap('s13c_roadblock', '/', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  g.police.addCrime(4.4);
}, 6000);

// 4. busted overlay — on foot beside a cruiser with wanted > 0
await snap('s13d_busted', '/', () => {
  const g = window.__game;
  g.police.addCrime(1.5);
  const c = g.police.cruisers?.[0] || g.vehicles.vehicles.find(v => v.mode === 'police' || v.isPolice);
  if (c) {
    g.player.placeAt({ x: c.pos.x + 1.4, y: 0, z: c.pos.z }, c.heading ?? 0);
  }
}, 3000);

// 5. pedestrian close-up — 4.5m, street level, day
await snap('s13e_pedclose', '/', () => {
  const g = window.__game;
  const p = (g.peds.peds || []).find(q => q.mesh?.visible !== false) || (g.peds.peds || [])[0];
  if (!p) return;
  const h = p.heading ?? 0;
  g.player.placeAt({ x: p.pos.x - Math.sin(h) * 4.5, y: 0, z: p.pos.z - Math.cos(h) * 4.5 }, h);
}, 1500);

// 6. street dog close-up
await snap('s13f_dog', '/', () => {
  const g = window.__game;
  const dogs = g.peds.dogs || [];
  const d = dogs.find(q => q.mesh?.visible !== false) || dogs[0];
  if (!d) return;
  const h = d.heading ?? 0;
  g.player.placeAt({ x: d.pos.x - Math.sin(h) * 3.5, y: 0, z: d.pos.z - Math.cos(h) * 3.5 }, h);
}, 1500);

// 7. prayer-flag banner + street close, from under it
await snap('s13g_flags', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -30 }, 0);
}, 1800);

// 8. full-city aerial — 170m up over the centre, looking down
await snap('s13h_aerial', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: 0 }, 0);
  const cam = g.camera;
  cam.position.set(0, 190, 120);
  cam.lookAt(0, 0, 0);
}, 2000);

// 9. stunt jump mid-air — launch the car off the nearest ramp
await snap('s13i_jump', '/', () => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  const r = g.stunts.ramps[0];
  // sit back on the ramp's approach lane, facing the ramp heading
  const a = r.angleY ?? r.heading ?? 0;
  const c = Math.cos(a), s = Math.sin(a);
  me.pos.set(r.x - s * 14, 0, r.z - c * 14);
  me.heading = a;
  me.speed = me.maxSpeed * 0.95;
}, 1300);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
