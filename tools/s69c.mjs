// s69c: final s69 segments — busted beat retry, roadblock zoom, race, monsoon.
// s69b lesson: __unstub() must ALWAYS be paired with __stub() — the race
// segment pumped 200 frames with real SwiftShader rendering and stalled.
// All pumps here go through pumpSim() which stubs/unstubs symmetrically.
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
// live game-camera frame: unstub -> pump -> stub, around a single render
const liveFrame = () => page.evaluate(() => { window.__unstub(); window.__pump(1); window.__stub(); });

// ============ 1. BUSTED BEAT (retry, cruiser inside 4.5m cornered radius) ============
const busted = await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  g.police.addCrime(2);
  const pv = g.state.vehicle;
  pv.vel.set(Math.sin(pv.heading) * 11, 0, Math.cos(pv.heading) * 11);
  pv.speed = 11;
  window.__pump(3);
  g.state.driving = false;
  g.state.vehicle = null;
  g.player.pos.set(pv.pos.x + 2.5, 0, pv.pos.z);
  const c = g.police._spawnCruiser(g.player.pos);
  if (c) {
    c.pos.set(g.player.pos.x + 3.6, 0, g.player.pos.z);
    c.heading = Math.atan2(g.player.pos.x - c.pos.x, g.player.pos.z - c.pos.z);
    c.speed = 0;
    c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
  }
  window.__pump(45); // 2.25 game-seconds: bustedTimer (1.6s) must trip
  return {
    wanted: g.police.wanted,
    bustedSeq: g.police.bustedSeq,
    rigs: (g.police._bustedRigs || []).length,
    cruiser: c ? { x: c.pos.x, z: c.pos.z } : null,
    player: { x: g.player.pos.x, z: g.player.pos.z },
  };
});
console.log('busted state:', JSON.stringify(busted));
if (busted.rigs > 0 || busted.bustedSeq > 0) {
  await liveFrame();
  await page.evaluate((b) => {
    const tx = b.cruiser ? (b.player.x + b.cruiser.x) / 2 : b.player.x;
    const tz = b.cruiser ? (b.player.z + b.cruiser.z) / 2 : b.player.z;
    window.__froze(tx + 3.6, 1.75, tz + 4.4, tx, 1.0, tz, 55);
  }, busted);
  await shot('s69_busted2');
} else {
  console.log('BUSTED BEAT DID NOT TRIP AGAIN');
}

// ============ 2. ROADBLOCK ZOOM ============
const rb = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0; g.police.bustedSeq = 0;
  for (const r of (g.police._bustedRigs || [])) { if (r.model) g.scene.remove(r.model); }
  g.police._bustedRigs = [];
  if (g.police.roadblock) g.police._removeRoadblock();
  window.__giveCar();
  g.police.addCrime(4);
  g.police.rbCooldown = 0;
  const pv = g.state.vehicle;
  let spawned = null;
  for (let i = 0; i < 120 && !spawned; i++) {
    pv.vel.set(Math.sin(pv.heading) * 11, 0, Math.cos(pv.heading) * 11);
    pv.speed = 11;
    window.__pump(1);
    if (g.police.roadblock) {
      spawned = { cx: g.police.roadblock.cx, cz: g.police.roadblock.cz, vertical: g.police.roadblock.vertical };
    }
  }
  if (spawned) { pv.vel.set(0, 0, 0); pv.speed = 0; }
  return { spawned, stars: g.police.stars, player: { x: pv.pos.x, z: pv.pos.z } };
});
console.log('roadblock state:', JSON.stringify(rb));
if (rb.spawned) {
  await liveFrame();
  await page.evaluate((r) => {
    const p = r.player;
    let dx = r.spawned.cx - p.x, dz = r.spawned.cz - p.z;
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    // 9m out, driver eye height, strip + board + constable all in frame
    window.__froze(r.spawned.cx - dx * 9, 1.6, r.spawned.cz - dz * 9, r.spawned.cx, 0.8, r.spawned.cz, 58);
  }, rb);
  await shot('s69_roadblock_zoom');
}

// ============ 3. RACE MID-LAP ============
const race = await page.evaluate(() => {
  const g = window.__game;
  if (g.police.roadblock) g.police._removeRoadblock();
  const near = g.vehicles.nearest(g.player.pos, 99999);
  if (near && !g.state.driving) {
    near.mode = 'player';
    g.state.vehicle = near;
    g.state.driving = true;
  }
  const p = g.state.vehicle;
  const gate = g.races.ring.position;
  p.pos.set(gate.x, 0, gate.z + 4);
  p.mesh.position.copy(p.pos);
  p.vel.set(0, 0, 0);
  window.__pump(200); // STUBBED — countdown (3.2s) + ~7s racing
  return {
    state: g.races.state,
    cpIdx: g.races.cpIdx,
    rivals: (g.races.rivals || []).map(x => ({ cp: x.cpIdx })),
    player: { x: p.pos.x, z: p.pos.z, h: p.heading },
    hud: g.races.hudText ? g.races.hudText() : null,
  };
});
console.log('race state:', JSON.stringify(race));
await liveFrame();
await shot('s69_race_live');
await page.evaluate((r) => {
  const g = window.__game;
  const p = g.state.vehicle;
  const fw = new g.THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
  window.__froze(p.pos.x - fw.x * 8, 2.2, p.pos.z - fw.z * 8, p.pos.x + fw.x * 25, 1.5, p.pos.z + fw.z * 25, 55);
}, race);
await shot('s69_race_cp');

// ============ 4. MONSOON NIGHT ============
const night = await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.94;
  g.monsoon.timer = 0; g.monsoon.rain = 1;
  window.__pump(20); // fog/sky lerps converge
  return { t: g.dayNight.time, rain: g.monsoon.rain };
});
console.log('night state:', JSON.stringify(night));
await liveFrame();
await shot('s69_monsoon_night');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
