// s69e: verify the s69 headlight rebalance + close out remaining evidence.
// - night drive: beam pool must paint the road 8-14m AHEAD (was: halo under
//   the car only, 60cd ~2 lux at 12m in physical units)
// - night cruiser: obstacle-clear camera pick (s69d's blind offset shot
//   framed a shopfront instead of the cruiser)
// - busted beat: shoot MID-window (~105 pumps; beat spans ticks ~59-190 at
//   ~27ms game-time per pumped tick)
// - race mid-lap: pump through countdown, steer player along checkpoints,
//   frame player + rivals while racing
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
  // camera position with a clear corridor to the target (city.obstacles AABBs)
  window.__clearCam = (tx, tz, baseA, dist, h) => {
    const g = window.__game;
    const clear = (fx, fz, cxt, czx) => {
      for (let i = 1; i <= 10; i++) {
        const k = i / 10;
        const x = fx + (cxt - fx) * k, z = fz + (czx - fz) * k;
        for (const o of g.city.obstacles) {
          if (Math.abs(x - o.x) < o.hw + 0.3 && Math.abs(z - o.z) < o.hz + 0.3) return false;
        }
      }
      return true;
    };
    for (let k = 0; k < 10; k++) {
      const a = baseA + (k % 2 ? 1 : -1) * (0.35 + Math.floor(k / 2) * 0.4);
      const cx = tx + Math.sin(a) * dist, cz = tz + Math.cos(a) * dist;
      if (clear(cx, cz, tx, tz)) return { cx, cz };
    }
    return { cx: tx + Math.sin(baseA) * dist, cz: tz + Math.cos(baseA) * dist };
  };
});
const shot = async (name) => {
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name, errors[0] || '');
};
const liveFrame = () => page.evaluate(() => { window.__unstub(); window.__pump(1); window.__stub(); });

// ============ 1. NIGHT DRIVE (beam re-verify) ============
const night = await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.94;
  window.__pump(10);
  window.__giveCar();
  const p = g.state.vehicle;
  // roll forward ~1 game-second
  for (let i = 0; i < 37; i++) {
    p.vel.set(Math.sin(p.heading) * 9, 0, Math.cos(p.heading) * 9);
    p.speed = 9;
    window.__pump(1);
  }
  return {
    t: g.dayNight.time, nightFactor: g.dayNight.nightFactor,
    player: { x: p.pos.x, z: p.pos.z, h: p.heading, speed: p.speed },
  };
});
console.log('night state:', JSON.stringify(night));
await liveFrame();
await shot('s69e_night_beam');

// ============ 2. NIGHT CRUISER (clear-corridor camera) ============
const nc = await page.evaluate(() => {
  const g = window.__game;
  const p = g.state.vehicle;
  g.police.wanted = 2;
  const c = g.police._spawnCruiser(p.pos);
  if (c) {
    // park the cruiser on the road AHEAD-BESIDE the player, visible in the beam
    const fw = new g.THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
    c.pos.set(p.pos.x + fw.x * 12 + fw.z * 3, 0, p.pos.z + fw.z * 12 - fw.x * 3);
    c.heading = p.heading + Math.PI;
    c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
  }
  return c ? { x: c.pos.x, z: c.pos.z, px: p.pos.x, pz: p.pos.z, h: p.heading } : null;
});
console.log('night cruiser:', JSON.stringify(nc));
if (nc) {
  await page.evaluate((c) => {
    const g = window.__game;
    // view from behind the PLAYER so the cruiser sits inside the headlight beam
    const back = c.h + Math.PI;
    const cx = c.px + Math.sin(back) * 6.5, cz = c.pz + Math.cos(back) * 6.5;
    const midX = (c.px + c.x) / 2, midZ = (c.pz + c.z) / 2;
    window.__froze(cx, 1.75, cz, midX, 1.0, midZ, 58);
  }, nc);
  await shot('s69e_night_cruiser');
}

// ============ 3. BUSTED BEAT (mid-window) ============
const busted = await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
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
  window.__pump(105); // ~2.8 game-seconds: beat tripped (~1.6s), ~1s left in window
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
    const tx = b.cruiser ? (b.player.x + b.cruiser.x) / 2 : b.player.x;
    const tz = b.cruiser ? (b.player.z + b.cruiser.z) / 2 : b.player.z;
    const pick = window.__clearCam(tx, tz, Math.PI / 2, 4.0, 1.6);
    window.__froze(pick.cx, 1.6, pick.cz, tx, 1.0, tz, 60);
  }, busted);
  await shot('s69e_busted_beat');
} else {
  console.log('BUSTED BEAT WINDOW MISSED AGAIN');
}

// ============ 4. RACE MID-LAP ============
const race = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  window.__giveCar();
  const p = g.state.vehicle;
  const gate = g.races.ring.position;
  p.pos.set(gate.x, 0, gate.z + 4);
  p.mesh.position.copy(p.pos);
  p.vel.set(0, 0, 0);
  // pump until racing (countdown ~3.2s ≈ 120 ticks), then race ~4 more seconds
  let waited = 0;
  while (g.races.state !== 'racing' && waited < 400) { window.__pump(5); waited += 5; }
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
    state: g.races.state, cpIdx: g.races.cpIdx,
    player: { x: p.pos.x, z: p.pos.z, h: p.heading },
    rival: best ? { x: best.pos.x, z: best.pos.z, h: best.heading, cp: best.cpIdx } : null,
    rivalDist: bd,
  };
});
console.log('race state:', JSON.stringify(race));
await liveFrame();
await shot('s69e_race_mid');
if (race.rival) {
  await page.evaluate((r) => {
    const g = window.__game;
    const p = g.state.vehicle;
    const rv = r.rival;
    // camera trailing the PLAYER (behind, at eye height) framing the rival ahead
    const back = p.heading + Math.PI;
    window.__froze(p.pos.x + Math.sin(back) * 7, 2.0, p.pos.z + Math.cos(back) * 7, rv.x, 1.0, rv.z, 55);
  }, race);
  await shot('s69e_race_rival');
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
