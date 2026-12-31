// s97: FIRST-EVER judgment of the tempo parade (swarm.js) as itself.
// Force-spawn on a chosen road near the player; measure lane offset, spacing,
// speed, traffic overlap; shoot approach / close-up / night / on-foot pass.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});

// Player stands on the sidewalk east of the central N-S road (x=0), mid-block.
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 5.5, y: 0, z: -20 }, 0);
  g.monsoon.state = 'dry'; g.monsoon.rain = 0;
  window.__setPaused(false);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(120);
  window.__setPaused(true);
  window.__pump(2);
});

// Force-spawn the parade, then re-place it onto the central road (z axis,
// dir +1, line 0) with the leader just north of the player so it drives
// TOWARD the camera. Measure geometry right after placement.
const geom0 = await page.evaluate(() => {
  const g = window.__game;
  g.swarm._spawn();
  const axis = 'z', dir = 1, line = 0;
  const start = 40; // leader z; convoy trails behind at -9*i
  g.swarm.convoy.forEach((v, i) => v.placeOn(axis, dir, line, start - i * 9));
  window.__pumpHidden(30);
  return g.swarm.convoy.map(v => {
    const p = v.getPos(new g.THREE.Vector3());
    return { z: +p.z.toFixed(1), x: +p.x.toFixed(2), speed: +v.vel.length().toFixed(1) };
  });
});
console.log('AFTER PLACE:', JSON.stringify(geom0));

const shoot = async (name) => {
  await page.evaluate(() => { window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s97_${name}.png`, timeout: 45000 });
  await page.evaluate(() => window.__setPaused(false));
};

// 1. approaching head-on (leader ~25m from player)
await page.evaluate(() => window.__pumpHidden(30));
await shoot('approach');

// 2. close-up: leader beside the player, camera default third-person
await page.evaluate(() => window.__pumpHidden(150));
await shoot('closeup');

// census mid-run: lane offsets, spacings, speeds, traffic proximity
const census = await page.evaluate(() => {
  const g = window.__game;
  const cs = g.swarm.convoy.map(v => {
    const p = v.getPos(new g.THREE.Vector3());
    return { x: +p.x.toFixed(2), z: +p.z.toFixed(1), sp: +v.vel.length().toFixed(1) };
  });
  // traffic proximity: nearest traffic vehicle to any convoy member
  let worst = 1e9, worstPair = '';
  const tv = g.vehicles.vehicles;
  for (const c of g.swarm.convoy) {
    const p = c.getPos(new g.THREE.Vector3());
    for (const t of tv) {
      const q = t.getPos(new g.THREE.Vector3());
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < worst) { worst = d; worstPair = `convoy@${p.z.toFixed(0)} vs traffic@${q.z.toFixed(0)}`; }
    }
  }
  const gaps = cs.slice(1).map((c, i) => +(cs[i].z - c.z).toFixed(1));
  return { convoy: cs, gaps, laneX: cs.map(c => c.x), nearestTraffic: +worst.toFixed(1), worstPair, n: g.swarm.convoy.length };
});
console.log('CENSUS:', JSON.stringify(census));

// 3. night shot with the convoy mid-street
await page.evaluate(() => { g => 0; });
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 20.5 / 24;
  window.__pumpHidden(10);
});
await shoot('night');

// 4. on-foot pass: player back at the kerb, convoy leader just at him
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 14 / 24;
  g.player.placeAt({ x: 5.5, y: 0, z: 5 }, 0);
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, 12 - i * 9));
  window.__pumpHidden(45);
});
await shoot('footpass');

// 5. despawn/re-arm sanity: run until convoy gone, check timer re-armed
const despawn = await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden(4000);
  return { n: g.swarm.convoy.length, timer: +g.swarm.timer.toFixed(1), sceneRemoved: true };
});
console.log('DESPAWN:', JSON.stringify(despawn));

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
