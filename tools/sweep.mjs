// Multi-pose sweep: one server/page boot, N placed shots.
// Usage: node tools/sweep.mjs <outPrefix>
// Poses: [name, x, z, headingDeg, timeOfDay, rain]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const prefix = process.argv[2] || 'sweep';
mkdirSync('shots', { recursive: true });

// Roads at multiples of 46, ROAD_HALF=5 -> stand at 46±2, look along the road.
const POSES = [
  ['street_day_north', 44, -60, 0, 10.5, 0],
  ['street_day_south', 48, 60, 180, 10.5, 0],
  ['street_day_east', -60, 44, 90, 10.5, 0],
  ['street_morning', 44, 0, 0, 8.2, 0],
  ['plaza_day', 0, -20, 0, 10.5, 0],
  ['street_dusk', 44, -60, 0, 17.8, 0],
  ['street_night', 44, -60, 0, 21.5, 0],
  ['street_rain', 44, -60, 0, 14, 1],
  ['canyon_aerial', 44, -30, 0, 10.5, 0],
];

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
// s84: pausing before step() has ever run freezes the world in an
// un-initialised state — the whole frame renders BLACK (s84lightsnap:
// lights report healthy values but every lit surface is black). Let the
// sim run a few seconds before the first pinned pose.
await page.waitForTimeout(3000);

for (const [name, x, z, hdg, time, rain] of POSES) {
  await page.evaluate(([px, pz, h, t, rn]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, h);
    // s83: POSES list is written in HOURS (21.5 = 9:30pm) but dayNight.time is
    // a 0-1 DAY FRACTION (0.5 = noon) that wraps %1 every update — assigning
    // hours raw landed every pose at a wrong, arbitrary time of day (the
    // s83reg run shot "night" poses the sun high). Convert here, once.
    if (t != null) g.dayNight.time = t / 24;
    // s84: TWO more drift channels found. (1) rain: the rn column was never
    // applied — monsoon.rain ran on its own random timer, so the "rain" pose
    // usually photographed a dry street and other poses inherited rain.
    // (2) CLOCK DRIFT: the game keeps running between placement and the
    // ~40s-later captured frame (~30 game-minutes) — the s83 "golden hour
    // near-black road" carry was largely this (sun below horizon by capture).
    // Pause freezes step() but keeps rendering, so the pinned state is what
    // lands on disk.
    g.monsoon.timer = 99999; g.monsoon.rain = rn || 0;
  }, [x, z, hdg * Math.PI / 180, time, rain]).catch(e => errors.push(name + ': ' + e.message));
  // s84: the pin and the pause must NOT share one evaluate — _night/sunHeight
  // are computed inside dayNight.update(), so pausing synchronously after the
  // pin froze the sun state at whatever the 3 s warm-up had reached (poses
  // captured with stale lighting: "aerial" at golden hour, rain pose night-dark).
  // Let a few frames run at the pinned time, THEN freeze.
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__setPaused(true)).catch(e => errors.push('pause: ' + e.message));
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `shots/${prefix}_${name}.png` });
  await page.evaluate(() => window.__setPaused(false));
  console.log('shot', name);
}

const st = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { pos: { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1) }, vehicles: g.vehicles ? g.vehicles.vehicles.length : null };
});
console.log('STATE:', JSON.stringify(st));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
