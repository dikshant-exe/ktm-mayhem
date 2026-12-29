// Multi-pose sweep: one server/page boot, N placed shots.
// Usage: node tools/sweep.mjs <outPrefix>
// Poses: [name, x, z, headingDeg, timeOfDay, rain]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const prefix = process.argv[2] || 'sweep';
mkdirSync('shots', { recursive: true });

// s86: poses RE-ANCHORED to the road grid (the s85 carry). heading 0 = +z
// (sin,cos), so PI views -z toward the mountains. Stand ON a road line
// (x=46k±2) at an intersection line (z=46k±2) looking straight along the road.
const POSES = [
  ['street_day_north', 44, -44, 180, 10.5, 0],
  ['street_day_south', -44, 46, 0, 10.5, 0],
  ['street_day_east', -44, 44, 90, 10.5, 0],
  ['street_morning', 44, -44, 0, 8.2, 0],
  ['plaza_day', 0, -20, 0, 10.5, 0],
  ['street_dusk', 44, -44, 180, 17.8, 0],
  ['street_night', 44, -44, 180, 21.5, 0],
  ['street_rain', 44, -44, 180, 14, 1],
  ['canyon_aerial', 44, -44, 180, 10.5, 0],
];

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

// s86 HARNESS REBUILD: this environment's software GL runs real rAF at a
// fraction of a frame per second (dt clamps in update() make every frame a
// ~17 ms sim step), so the camera boom's 0.0008^dt lerp crawled ~1 m/s —
// poses were captured mid-flight over the city blocks (s86base/s86anch/
// s86fix all walls-in-face; tools/tmp/s86_poseprobe.mjs + s86_onepose.mjs
// evidence), and the un-pumped page also hung page.screenshot at
// "fonts loaded". Replace rAF with a manual pump BEFORE page load — the
// same shim every s84/s85 tool used (tools/tmp/s85_regimes.mjs).
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
// s86: boot takes 2-4 min under software GL — the old 120 s timeout died
// mid-boot (the rAF shim means nothing pumps until __game exists, so the
// wait is pure page-evaluate polling).
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
// s84: pausing before step() has ever run freezes the world in an
// un-initialised state — the whole frame renders BLACK. Pump warm-up frames.
await page.evaluate(() => window.__pump(30));

for (const [name, x, z, hdg, time, rain] of POSES) {
  await page.evaluate(([px, pz, h, rn]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, h);
    g.monsoon.timer = 99999; g.monsoon.rain = rn || 0;
    // s86: the boom lerps at 0.0008^dt; pump enough simulated seconds to
    // fully converge before anything is pinned (600 frames = 10 s sim —
    // 0.89^600 is zero). Pausing mid-lerp was the walls-in-face bug.
    window.__pump(600);
    // s83: POSES list is written in HOURS but dayNight.time is a 0-1 DAY
    // FRACTION (0.5 = noon) that wraps %1 every update. Convert here.
    // s84: the pin must land while updates RUN (unpaused), then a few frames
    // pump so _night/sunHeight recompute at the pinned time, THEN freeze.
    window.__setPaused(false);
    g.dayNight.time = time / 24;
    window.__pump(8);
    window.__setPaused(true);
  }, [x, z, hdg * Math.PI / 180, time, rain]).catch(e => errors.push(name + ': ' + e.message));
  // s86: the s86base run DIED at street_night — screenshot hung after
  // "fonts loaded" and the uncaught TimeoutError killed the remaining poses.
  // Bound it and keep going; a missing frame beats a dead sweep.
  try {
    await page.screenshot({ path: `shots/${prefix}_${name}.png`, timeout: 45000 });
  } catch (e) {
    errors.push(name + ': screenshot ' + e.message.split('\n')[0]);
    try { await page.screenshot({ path: `shots/${prefix}_${name}.png`, timeout: 45000 }); } catch {}
  }
  console.log('shot', name, errors[0] || ''); errors.length = 0;
}

const st = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { pos: { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1) }, vehicles: g.vehicles ? g.vehicles.vehicles.length : null };
});
console.log('STATE:', JSON.stringify(st));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
