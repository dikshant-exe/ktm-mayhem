// s98: judge the UNJUDGED night-parade fix (swarm/vehicles/main dial changes
// sitting in the tree since the lost s98 session). s97_shots was reused but
// its ped clear runs at setup only — peds RECYCLE into the radius during the
// pump frames and a world ped stood in front of the lens all night run
// (s97c_night_line/pass both blocked by a backlit ped + bump toast).
// Harness fix: re-apply the radius clear RIGHT BEFORE each screenshot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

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
  g.monsoon.state = 'dry'; g.monsoon.timer = 1e9; g.monsoon.rain = 0;
  // peds must not re-announce the bump toast into the shot either
  g.ui?.toast && (g.ui.toastEl ? g.ui.toastEl.style.visibility = 'hidden' : 0);
});
const setup = async (time, x = 6.5, z = -10) => {
  await page.evaluate(([tm, px, pz]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, 0); // east kerb, sightline north
    g.dayNight.time = tm;
    window.__setPaused(false);
    window.__pumpHidden(60);
  }, [time, x, z]);
};
// the s51e radius clear — callable immediately before a screenshot
const clearNear = async (r = 18) => {
  await page.evaluate((rad) => {
    const g = window.__game;
    const px = g.player.pos.x, pz = g.player.pos.z;
    const near = (o, f = 1) => { const p = o.position; return p && Math.hypot((p.x - px) * f, (p.z - pz) * f) < rad; };
    if (g.peds && g.peds.peds) for (const p of g.peds.peds) if (p.model && near(p.model)) p.model.visible = false;
    if (g.cows && g.cows.cows) for (const c of g.cows.cows) { const m = c.group || c.mesh; if (m && near(m)) m.visible = false; }
    for (const v of g.vehicles.vehicles) if (v.mode === 'parked' && near(v.mesh)) v.mesh.visible = false;
    if (g.market && g.market.groups) for (const gr of g.market.groups) if (near(gr, 1.2)) gr.visible = false;
  }, r);
};
const spawnParade = async (leaderAlong) => {
  await page.evaluate((la) => {
    const g = window.__game;
    // _spawn pushes into the EXISTING convoy (update() guarantees it empty;
    // direct calls must clear — stacked convoys polluted the first s98 run)
    for (const v of g.swarm.convoy) g.scene.remove(v.mesh);
    g.swarm.convoy = [];
    g.swarm._spawn();
    g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, la - i * 9));
  }, leaderAlong);
};
const shoot = async (name) => {
  await clearNear();
  await page.evaluate(() => {
    // on-foot third-person camera puts the player's own back across the
    // frame centre — hide the BODY for the shot (camera unchanged)
    window.__game.player.setVisible(false);
    window.__setPaused(true); window.__pump(2);
  });
  await page.screenshot({ path: `shots/s98_${name}.png`, timeout: 45000 });
  await page.evaluate(() => { window.__game.player.setVisible(true); window.__setPaused(false); });
};

// NIGHT LINE: whole procession 40-90m out, oncoming (the old "three
// headlight dots and a toast" pose)
await setup(20.5 / 24);
await spawnParade(60);
await page.evaluate(() => window.__pumpHidden(40));
await shoot('night_line_far');

// NIGHT PASS: leader ~20m out, line spanning past the camera
await spawnParade(24);
await page.evaluate(() => window.__pumpHidden(30));
await shoot('night_pass_close');

// NIGHT SIDE: leader abreast of the player (crossing the frame)
await spawnParade(10);
await page.evaluate(() => window.__pumpHidden(20));
await shoot('night_side');

// DAY REGRESSION: the s98 dials are night-scaled — check no daylight glow
await setup(14 / 24);
await spawnParade(50);
await page.evaluate(() => window.__pumpHidden(30));
await shoot('day_line');

// DUSK: the dial midpoint (night~0.5) — bulbs should be warming up, not off
await setup(18.4 / 24);
await spawnParade(50);
await page.evaluate(() => window.__pumpHidden(30));
await shoot('dusk_line');

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
