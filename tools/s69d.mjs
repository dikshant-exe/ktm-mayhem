// s69d: last s69 evidence — clean race mid-lap, busted beat (130 pumps:
// 130 x 16.7ms = 2.2s > 1.6s bustedTimer; s69b's 45 pumps was only 0.75s),
// night headlight pool probe, night cruiser visibility.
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

// ============ 1. CLEAN RACE MID-LAP ============
const race = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  if (g.police.onWantedChange) g.police.onWantedChange(0);
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  window.__giveCar();
  const p = g.state.vehicle;
  const gate = g.races.ring.position;
  p.pos.set(gate.x, 0, gate.z + 4);
  p.mesh.position.copy(p.pos);
  p.vel.set(0, 0, 0);
  window.__pump(200); // countdown 3.2s -> racing
  const started = g.races.state;
  // drive the player toward the active checkpoint for ~5 game-seconds
  for (let i = 0; i < 300; i++) {
    const t = g.races.ring.position;
    const dx = t.x - p.pos.x, dz = t.z - p.pos.z;
    const L = Math.hypot(dx, dz) || 1;
    p.heading = Math.atan2(dx / L, dz / L);
    p.vel.set(Math.sin(p.heading) * 13, 0, Math.cos(p.heading) * 13);
    p.speed = 13;
    window.__pump(1);
    if (g.races.state !== 'racing') break;
  }
  // nearest rival for camera framing
  let best = null, bd = 1e9;
  for (const r of g.races.rivals) {
    const d = Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z);
    if (d < bd) { bd = d; best = r; }
  }
  return {
    started, state: g.races.state, cpIdx: g.races.cpIdx,
    player: { x: p.pos.x, z: p.pos.z, h: p.heading },
    rival: best ? { x: best.pos.x, z: best.pos.z, cp: best.cpIdx } : null,
    rivalDist: bd, wanted: g.police.wanted,
  };
});
console.log('race state:', JSON.stringify(race));
await liveFrame();
await shot('s69_race_clean');
if (race.rival) {
  await page.evaluate((r) => {
    const g = window.__game;
    const p = g.state.vehicle;
    const rv = r.rival;
    // camera behind player, framing both player and the nearest rival
    const mx = (p.pos.x + rv.x) / 2, mz = (p.pos.z + rv.z) / 2;
    let dx = mx - p.pos.x, dz = mz - p.pos.z;
    const L = Math.hypot(dx, dz) || 1;
    window.__froze(mx - (dx / L) * 9, 2.3, mz - (dz / L) * 9, mx, 1.0, mz, 52);
  }, race);
  await shot('s69_race_rival');
}

// ============ 2. BUSTED BEAT (130 pumps) ============
const busted = await page.evaluate(() => {
  const g = window.__game;
  g.races._cleanupRivals ? g.races._cleanupRivals() : null;
  if (g.races.state !== 'idle' && g.races.state !== 'done') { /* bail out of race */ }
  g.state.driving = false;
  if (g.state.vehicle) { g.state.vehicle.mode = 'parked'; g.state.vehicle = null; }
  const pv = g.player.pos;
  g.police.addCrime(2);
  const c = g.police._spawnCruiser(pv);
  if (c) {
    c.pos.set(pv.x + 3.6, 0, pv.z);
    c.heading = Math.atan2(pv.x - c.pos.x, pv.z - c.pos.z);
    c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
  }
  window.__pump(130); // 2.2 game-seconds: bustedTimer (1.6s) must trip
  return {
    wanted: g.police.wanted, bustedSeq: g.police.bustedSeq,
    rigs: (g.police._bustedRigs || []).length,
    cruiser: c ? { x: c.pos.x, z: c.pos.z } : null,
    player: { x: pv.x, z: pv.z },
  };
});
console.log('busted state:', JSON.stringify(busted));
if (busted.bustedSeq > 0 || busted.rigs > 0) {
  await liveFrame();
  await page.evaluate((b) => {
    const tx = b.cruiser ? (b.player.x + b.cruiser.x) / 2 : b.player.x;
    const tz = b.cruiser ? (b.player.z + b.cruiser.z) / 2 : b.player.z;
    window.__froze(tx + 3.2, 1.6, tz + 4.2, tx, 1.0, tz, 58);
  }, busted);
  await shot('s69_busted_beat');
} else {
  console.log('BUSTED STILL NOT TRIPPING — investigate police.update inputs');
}

// ============ 3. NIGHT HEADLIGHTS (dry) ============
const night = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  g.dayNight.time = 0.94;
  window.__pump(10);
  window.__giveCar();
  const p = g.state.vehicle;
  window.__pump(8); // rolling at night
  return {
    t: g.dayNight.time,
    nightFactor: g.dayNight.nightFactor,
    headInt: g.scene.children.length ? 'probe-below' : null,
    player: { x: p.pos.x, z: p.pos.z, h: p.heading, speed: p.speed },
  };
});
console.log('night state:', JSON.stringify(night));
await liveFrame();
await shot('s69_night_drive');

// headlight intensity probe ( SpotLight lives under the vehicle mesh now )
const probe = await page.evaluate(() => {
  const g = window.__game;
  let found = null;
  g.scene.traverse(o => {
    if (o.isSpotLight && o.color && o.color.getHexString() === 'ffe9a8') {
      found = { intensity: o.intensity, distance: o.distance, angle: o.angle, parent: o.parent ? o.parent.type : null };
    }
  });
  return found;
});
console.log('headlight probe:', JSON.stringify(probe));

// ============ 4. NIGHT CRUISER ============
const nc = await page.evaluate(() => {
  const g = window.__game;
  const p = g.state.vehicle;
  g.police.wanted = 2;
  const c = g.police._spawnCruiser(p.pos);
  if (c) {
    const fw = new g.THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
    c.pos.set(p.pos.x + fw.x * 14, 0, p.pos.z + fw.z * 14);
    c.heading = p.heading;
    c.speed = 8;
    c.mesh.position.copy(c.pos);
  }
  return c ? { x: c.pos.x, z: c.pos.z } : null;
});
console.log('night cruiser:', JSON.stringify(nc));
if (nc) {
  await page.evaluate((c) => {
    const g = window.__game;
    const p = g.state.vehicle;
    const dx = c.x - p.pos.x, dz = c.z - p.pos.z;
    const L = Math.hypot(dx, dz) || 1;
    window.__froze(c.x - (dx / L) * 7, 1.9, c.z - (dz / L) * 7, c.x, 1.0, c.z, 50);
  }, nc);
  await shot('s69_night_cruiser');
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
