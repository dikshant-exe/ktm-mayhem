// s69f: final s69 evidence, fully deterministic placement (no blind driving).
// s69e lesson: constant-velocity blind drives leave the road (plaza, peds,
// tipped scooter). Everything here teleports onto the x=0 road facing +z.
// Segments: night beam pool, night cruiser in-beam, busted beat @90 pumps,
// race mid-lap (teleport to ring CENTER — start radius is 3.5, gate+4 failed).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4473;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    let done = 0;
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
      done++;
    }
    return done;
  };
});

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
  if (i % 10 === 9) console.log('waiting for __game...', i);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__realRender = g.renderer.render.bind(g.renderer);
  window.__stub = () => { g.renderer.render = () => {}; };
  window.__unstub = () => { g.renderer.render = window.__realRender; };
  window.__stub();
  window.__froze = (px, py, pz, tx, ty, tz, fov) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov || 55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
    window.__stub();
  };
});
const shot = async (name) => {
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name, errors[0] || '');
};
const liveFrame = () => page.evaluate(() => { window.__unstub(); window.__pump(1); window.__stub(); });
const onRoad = () => page.evaluate(() => {
  // x=0 road, facing +z, stopped
  const g = window.__game;
  window.__giveCar();
  const p = g.state.vehicle;
  p.pos.set(0, 0, -26);
  p.heading = 0;
  p.mesh.position.set(0, p.mesh.position.y, -26);
  p.mesh.rotation.y = 0;
  p.vel.set(0, 0, 0);
  p.speed = 0;
  return true;
});

// ============ 1. NIGHT BEAM ============
await page.evaluate(() => { const g = window.__game; g.dayNight.time = 0.94; });
await onRoad();
await page.evaluate(() => { window.__pump(12); }); // settle, lamps on
await liveFrame();
await shot('s69f_night_beam');

// ============ 2. NIGHT CRUISER IN BEAM ============
const nc = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 2;
  const c = g.police._spawnCruiser({ x: 0, z: -26 });
  if (c) {
    c.pos.set(3, 0, -13);
    c.heading = Math.PI;
    c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
    c.mesh.rotation.y = Math.PI;
  }
  return c ? { x: c.pos.x, z: c.pos.z } : null;
});
console.log('night cruiser:', JSON.stringify(nc));
if (nc) {
  await page.evaluate(() => {
    window.__froze(0, 1.8, -33.5, 1.5, 1.0, -19, 58);
  });
  await shot('s69f_night_cruiser');
}

// ============ 3. BUSTED BEAT @90 pumps ============
const busted = await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  g.state.driving = false;
  if (g.state.vehicle) { g.state.vehicle.mode = 'parked'; g.state.vehicle = null; }
  const pv = g.player.pos;
  pv.set(20, 0, 40);
  g.police.addCrime(2);
  const c = g.police._spawnCruiser(pv);
  if (c) {
    c.pos.set(pv.x + 3.6, 0, pv.z);
    c.heading = Math.atan2(pv.x - c.pos.x, pv.z - c.pos.z);
    c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
  }
  window.__pump(90); // ~4.5 game-seconds: trip ~1.6s, window 3.5s -> mid-beat
  return {
    wanted: g.police.wanted, bustedSeq: g.police.bustedSeq,
    rigs: (g.police._bustedRigs || []).length,
    cruiser: c ? { x: c.pos.x, z: c.pos.z } : null,
    player: { x: pv.x, z: pv.z },
  };
});
console.log('busted state:', JSON.stringify(busted));
if (busted.rigs > 0 || (busted.bustedSeq > 0 && busted.bustedSeq < 3.5)) {
  await liveFrame();
  await page.evaluate((b) => {
    const tx = (b.player.x + b.cruiser.x) / 2, tz = (b.player.z + b.cruiser.z) / 2;
    window.__froze(tx + 3.4, 1.7, tz + 4.0, tx, 1.0, tz, 60);
  }, busted);
  await shot('s69f_busted_beat');
} else {
  console.log('BUSTED WINDOW MISSED');
}

// ============ 4. RACE MID-LAP (ring CENTER, radius is 3.5) ============
const race = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  window.__giveCar();
  const p = g.state.vehicle;
  const gate = g.races.ring.position;
  p.pos.set(gate.x, 0, gate.z); // center of the start ring
  p.mesh.position.copy(p.pos);
  p.vel.set(0, 0, 0);
  let waited = 0;
  while (g.races.state !== 'racing' && waited < 400) { window.__pump(5); waited += 5; }
  const started = g.races.state;
  for (let i = 0; i < 150 && g.races.state === 'racing'; i++) {
    const t = g.races.ring.position;
    const dx = t.x - p.pos.x, dz = t.z - p.pos.z;
    const L = Math.hypot(dx, dz) || 1;
    p.heading = Math.atan2(dx / L, dz / L);
    p.vel.set(Math.sin(p.heading) * 13, 0, Math.cos(p.heading) * 13);
    p.speed = 13;
    window.__pump(1);
  }
  let best = null, bd = 1e9;
  for (const r of g.races.rivals) {
    const d = Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z);
    if (d < bd) { bd = d; best = r; }
  }
  return {
    started, state: g.races.state, cpIdx: g.races.cpIdx,
    player: { x: p.pos.x, z: p.pos.z, h: p.heading },
    rival: best ? { x: best.pos.x, z: best.pos.z, h: best.heading, cp: best.cpIdx } : null,
    rivalDist: bd,
  };
});
console.log('race state:', JSON.stringify(race));
await liveFrame();
await shot('s69f_race_mid');
if (race.rival && race.rivalDist < 60) {
  await page.evaluate((r) => {
    const g = window.__game;
    const p = g.state.vehicle;
    const rv = r.rival;
    const back = p.heading + Math.PI;
    window.__froze(p.pos.x + Math.sin(back) * 7, 2.0, p.pos.z + Math.cos(back) * 7, rv.x, 1.0, rv.z, 55);
  }, race);
  await shot('s69f_race_rival');
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
