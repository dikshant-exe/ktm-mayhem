// s69 fresh-eyes battery: LIVE GAMEPLAY STATES never visually judged.
// Every prior verdict for chase/roadblock/busted/race was programmatic —
// s13's attempts died in headless slow-mo. The s68 __pump harness reaches
// them deterministically. One server run, many snaps.
// Scenes: police chase (chase-cam + close), nakabandi roadblock ahead,
// busted beat with constable, race mid-lap vs rivals, monsoon night street.
// NOTE: player state = g.state.vehicle / g.state.driving (NOT vehicles.
// playerVehicle — that's the AI system's handle and stays null).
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
// cold starts can take minutes headless — poll patiently (120s timeout died here once)
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
  if (i % 10 === 9) console.log('waiting for __game...', i);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
});
const sanity = await page.evaluate(() => {
  const ai = window.__game.vehicles.vehicles.find(v => v.mode === 'ai');
  const x0 = ai ? ai.pos.x : null;
  const n = window.__pump(10);
  return { ticks: n, aiMoved: ai ? Math.abs(ai.pos.x - x0) : 0 };
});
console.log('pump sanity:', JSON.stringify(sanity));
if (!sanity.ticks) { console.log('PUMP FAILED'); process.exit(1); }

const shot = async (name, evalFn, arg) => {
  if (evalFn) await page.evaluate(evalFn, arg);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name, errors[0] || '');
};
// frozen custom camera close-up (chase cam can't be parked)
await page.evaluate(() => {
  window.__froze = (px, py, pz, tx, ty, tz, fov) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov || 55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  };
});

// ============ 1. POLICE CHASE ============
const chase = await page.evaluate(() => {
  const g = window.__game;
  const got = window.__giveCar();
  g.police.addCrime(3);
  const pv = g.state.vehicle;
  const move = (n) => {
    for (let i = 0; i < n; i++) {
      if (pv) {
        pv.vel.set(Math.sin(pv.heading) * 11, 0, Math.cos(pv.heading) * 11);
        pv.speed = 11;
      }
      window.__pump(1);
    }
  };
  move(80);
  const cru = g.police.cruisers.map(c => ({ x: c.pos.x, z: c.pos.z, h: c.heading, d: Math.hypot(c.pos.x - pv.pos.x, c.pos.z - pv.pos.z) }));
  return { gave: got, player: pv ? { x: pv.pos.x, z: pv.pos.z, h: pv.heading } : null, cruisers: cru, stars: g.police.stars };
});
console.log('chase state:', JSON.stringify(chase));
await page.evaluate(() => { window.__pump(1); });
await shot('s69_chase_cam');
if (chase.player && chase.cruisers.length) {
  await page.evaluate((st) => {
    const g = window.__game;
    let best = null, bd = 1e9;
    for (const c of g.police.cruisers) {
      const d = Math.hypot(c.pos.x - st.player.x, c.pos.z - st.player.z);
      if (d < bd) { bd = d; best = c; }
    }
    best.mesh.updateMatrixWorld(true);
    const fw = new g.THREE.Vector3(Math.sin(best.heading), 0, Math.cos(best.heading));
    window.__froze(best.pos.x + fw.x * 7 + fw.z * 3.2, 1.6, best.pos.z + fw.z * 7 - fw.x * 3.2, best.pos.x, 0.9, best.pos.z, 45);
  }, chase);
  await shot('s69_cruiser_close');
}

// ============ 2. NAKABANDI ROADBLOCK ============
// Wanted 4+, player vehicle at speed; the strip spawns ~65m ahead of travel.
const rbProbe = await page.evaluate(() => {
  const g = window.__game;
  g.police.addCrime(1.2);
  const pv = g.state.vehicle;
  const move = (n) => {
    for (let i = 0; i < n; i++) {
      pv.vel.set(Math.sin(pv.heading) * 11, 0, Math.cos(pv.heading) * 11);
      pv.speed = 11;
      window.__pump(1);
    }
  };
  move(140);
  let found = null;
  g.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.type === 'ConeGeometry' && o.parent && o.parent.children.length > 10) found = o.parent;
  });
  if (found) {
    found.updateMatrixWorld(true);
    const b = new g.THREE.Box3().setFromObject(found);
    const c = b.getCenter(new g.THREE.Vector3());
    return { ok: true, x: c.x, z: c.z, stars: g.police.stars };
  }
  return { ok: false, stars: g.police.stars, player: { x: pv.pos.x, z: pv.pos.z } };
});
console.log('roadblock probe:', JSON.stringify(rbProbe));
if (rbProbe.ok) {
  await page.evaluate((p) => { window.__froze(p.x + 9, 2.6, p.z + 14, p.x, 0.8, p.z, 55); }, rbProbe);
  await shot('s69_roadblock');
} else {
  console.log('NO ROADBLOCK SPAWNED');
  await shot('s69_road_ahead');
}

// ============ 3. BUSTED BEAT ============
const busted = await page.evaluate(() => {
  const g = window.__game;
  const pv = g.state.vehicle;
  if (pv) {
    g.state.driving = false;
    g.state.vehicle = null;
    g.player.pos.set(pv.pos.x + 2.5, 0, pv.pos.z);
  }
  g.police.addCrime(2);
  const c = g.police._spawnCruiser(g.player.pos);
  if (c) { c.pos.set(g.player.pos.x + 6, 0, g.player.pos.z); c.mesh.position.copy(c.pos); }
  window.__pump(100); // 5 game-seconds: bustedTimer (1.6s) should trip
  return {
    wanted: g.police.wanted,
    bustedSeq: g.police.bustedSeq,
    constables: (g.police._constableRigs || []).length,
    cruisers: g.police.cruisers.map(c => ({ d: Math.hypot(c.pos.x - g.player.pos.x, c.pos.z - g.player.pos.z), s: c.speed })),
    player: { x: g.player.pos.x, z: g.player.pos.z },
  };
});
console.log('busted state:', JSON.stringify(busted));
await page.evaluate((b) => {
  window.__froze(b.player.x + 5, 1.9, b.player.z + 4.5, b.player.x, 1.0, b.player.z, 50);
}, busted);
await shot('s69_busted');

// ============ 4. RACE MID-LAP ============
const race = await page.evaluate(() => {
  const g = window.__game;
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
  window.__pump(200); // countdown (3s) + racing
  return {
    state: g.races.state,
    cpIdx: g.races.cpIdx,
    rivals: (g.races.rivals || []).map(x => ({ cp: x.cpIdx })),
    player: { x: p.pos.x, z: p.pos.z },
    hud: g.races.hudText ? g.races.hudText() : null,
  };
});
console.log('race state:', JSON.stringify(race));
await page.evaluate(() => { window.__pump(1); });
await shot('s69_race_live');
await page.evaluate((r) => {
  const g = window.__game;
  const p = g.state.vehicle;
  const fw = new g.THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
  window.__froze(p.pos.x - fw.x * 8, 2.2, p.pos.z - fw.z * 8, p.pos.x + fw.x * 25, 1.5, p.pos.z + fw.z * 25, 55);
}, race);
await shot('s69_race_cp');

// ============ 5. MONSOON NIGHT ============
await page.goto(`http://localhost:${PORT}/?time=0.94`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 0; g.monsoon.rain = 1;
  window.__pump(30);
});
await shot('s69_monsoon_night');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
