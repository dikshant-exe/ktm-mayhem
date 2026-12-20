// s31 verify: re-judge the phase-5 action visuals after the explosion +
// fireworks rebuilds. Fixes the s31evidence harness traps:
//   - chase/roadblock: player now DRIVES (an on-foot player gets busted or
//     never reaches the >=6 m/s roadblock gate — both nulls were harness)
//   - lamp/van/rain: clear-line camera picker, traffic frozen before pick
//   - fireworks: shot AT the burst (~1.0s), not 2.6s after it faded
//   - blast: real pipeline (takeDamage -> wreck + explode) so the husk is
//     judged with the effect
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4238', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4238/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to, gamecam = false) {
  await page.evaluate(([from, to, gamecam]) => {
    const g = window.__game;
    if (gamecam) {
      // billboarded quads (smoke, skid) face g.camera — move the GAME
      // camera to the vantage and render with it, or every quad is edge-on
      // to the shot and invisible (s31 mid-blast: smoke unjudgeable)
      g.camera.position.set(...from);
      g.camera.lookAt(...to);
      g.camera.updateMatrixWorld(true);
      g.renderer.render(g.scene, g.camera);
      return;
    }
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, gamecam]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s31v_${name}.png`, timeout: 90000 });
  console.log('shot', name);
}
// orbit candidates around `to`, first with a clear line wins
// opts.az0: prefer azimuths near this direction (e.g. rear-3/4 of a vehicle)
async function clearSnap(name, to, dist = 6, opts = {}) {
  const picked = await page.evaluate(([to, dist, opts]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster();
    g.scene.updateMatrixWorld(true);
    const meshes = [];
    g.scene.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o);
    });
    const target = new g.THREE.Vector3(...to);
    const baseAzs = opts.azs ?? [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, 0.1, -3.0];
    let azs = baseAzs;
    if (opts.az0 !== undefined) {
      // sort by angular distance to the preferred direction
      azs = [...baseAzs].sort((a, b) =>
        Math.abs(Math.atan2(Math.sin(a - opts.az0), Math.cos(a - opts.az0))) -
        Math.abs(Math.atan2(Math.sin(b - opts.az0), Math.cos(b - opts.az0))));
    }
    const cands = [];
    for (const az of azs) {
      for (const y of [opts.eye ?? 1.8, 2.6, 4.0]) cands.push([az, y]);
    }
    const dir = new g.THREE.Vector3();
    for (const [az, y] of cands) {
      const from = new g.THREE.Vector3(
        target.x + Math.sin(az) * dist, y, target.z + Math.cos(az) * dist);
      if (from.y < 1.2) continue;
      dir.subVectors(target, from);
      const d = dir.length();
      ray.set(from, dir.normalize());
      ray.far = d - 0.8;
      let hits;
      try { hits = ray.intersectObjects(meshes, false); } catch (e) { continue; }
      if (hits && !hits.length) return { from: [from.x, from.y, from.z], az, y };
    }
    return null;
  }, [to, dist, opts]);
  if (!picked) { console.log('no clear pose for', name); return false; }
  await snap(name, picked.from, to);
  return true;
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- A. police cruiser mid-chase ----------
// Headless SwiftShader runs the loop at ~0.3fps with clamped dt (~70x slow):
// waiting for a real pursuit is impossible (both prior runs timed out on
// this, NOT a game bug — s31probe2). Drive the sim: spawn a cruiser, place
// it mid-pursuit at 15m, add heat so sirens/lights are live, freeze, shoot.
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    g.police.addCrime(3);
    const v = g.police._spawnCruiser(g.player.pos);
    if (!v) return null;
    // put it on the road 15m out, nose toward the player
    const px = g.player.pos.x, pz = g.player.pos.z;
    v.pos.set(px + 9, 0, pz + 12);
    v.heading = Math.atan2(px - v.pos.x, pz - v.pos.z);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, v.heading, 0);
    g.police.update(0.016, g.player.pos, g.state.vehicle);
    return { x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2) };
  });
  console.log('cruiser', JSON.stringify(info));
  if (info) {
    await freeze();
    // deterministic open-air vantage: park the cruiser mid-pursuit on the
    // empty straight road (x=0) and shoot from fixed poses — the orbit
    // picker keeps passing inside-building poses (backfaces don't raycast)
    await page.evaluate(() => {
      const g = window.__game;
      const v = g.police.cruisers[0];
      if (!v) return;
      v.pos.set(2.6, 0, 80);
      v.heading = 0.4;
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, v.heading, 0);
      v.mesh.updateMatrixWorld(true);
    });
    // behind = -forward; forward = (sin h, cos h), rear face is min.z
    await snap('chase_rear34', [2.6 - Math.sin(0.4) * 7 + 2.0, 1.9, 80 - Math.cos(0.4) * 7 + 1.2], [2.6, 0.9, 80]);
    await snap('chase_front34', [2.6 + Math.sin(0.4) * 6.5 + 1.6, 2.3, 80 + Math.cos(0.4) * 6.5 + 1.0], [2.6, 1.2, 80]);
    await thaw();
  }
}

// ---------- B. nakabandi roadblock ----------
// Same slowness story: spawn it directly with a fast fake vel (the gate
// needs playerVehicle speed > 6 at one tick).
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    g.police.addCrime(4.6);
    const v = g.state.vehicle;
    // move to a clean street first — the spawn-near-player default put the
    // last roadblock inside the market stalls, fully occluded
    g.player.pos.set(-2, 0, 92);
    v.pos.copy(g.player.pos);
    v.pos.x += 2;
    v.heading = 0;                 // north along the z=92 road
    v.mesh.position.copy(v.pos);
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    v.vel.set(fx * 12, 0, fz * 12);
    g.police.rbCooldown = 0;
    g.police._spawnRoadblock(g.player.pos, v);
    if (!g.police.roadblock) return null;
    const box = new (g.THREE.Box3)().setFromObject(g.police.roadblock.group);
    const c = box.getCenter(new g.THREE.Vector3());
    return { x: +c.x.toFixed(1), y: +c.y.toFixed(1), z: +c.z.toFixed(1), vertical: g.police.roadblock.vertical };
  });
  console.log('roadblock', JSON.stringify(info));
  if (info) {
    await freeze();
    const vert = info.vertical;
    const ax = vert ? 1 : 0, az = vert ? 0 : 1;
    await snap('rb_approach', [info.x + ax * 14 + (vert ? 2.5 : 0), 2.6, info.z + az * 14 + (vert ? 0 : 2.5)], [info.x, 1.2, info.z]);
    await snap('rb_close', [info.x + ax * 6.5 + az * 4.5, 1.9, info.z + az * 6.5 + ax * 4.5], [info.x, 1.0, info.z]);
    await thaw();
  }
}

// ---------- C. explosion: REAL pipeline (wreck + effect together) ----------
await load('?time=0.5');
{
  const car = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind !== 'scooter');
    return list.slice(0, 5).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind }));
  });
  console.log('blast cars', JSON.stringify(car));
  if (car.length) {
    const c = car[0];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await page.evaluate(([x, z]) => {
      const g = window.__game;
      const v = g.vehicles.vehicles.find(v => v && !v.wrecked && Math.abs(v.pos.x - x) < 0.6 && Math.abs(v.pos.z - z) < 0.6);
      v.takeDamage(999);   // real: explode() fires via onDestroy, husk chars
    }, [c.x, c.z]);
    await freeze();
    // age the effect deterministically — rAF is ~0.3fps headless, so wall
    // waits told us nothing about effect AGE (all three prior shots were
    // the young phase)
    const step = (n) => page.evaluate((n) => {
      const g = window.__game;
      for (let i = 0; i < n; i++) g.explosions.update(1 / 30, g.camera.quaternion);
    }, n);
    await step(4);      // age ~0.13s
    await snap('blast_young', [c.x - fx * 11 + 4, 2.2, c.z - fz * 11 + 3], [c.x, 1.6, c.z], true);
    await step(30);     // age ~1.1s: fringe tail + smoke climbing
    await snap('blast_mid', [c.x - fx * 12 + 4, 2.6, c.z - fz * 12 + 3], [c.x, 1.8, c.z], true);
    await step(60);     // age ~2.1s: smoke only + charred husk + debris
    await snap('blast_late', [c.x - fx * 10 + 3, 2.0, c.z - fz * 10 + 2.5], [c.x, 1.2, c.z], true);
    await thaw();
  }
}

// ---------- D. monsoon rain (clear-line cameras + dry A/B) ----------
// Same vantage dry and wet: the wet-asphalt treatment is a JUDGMENT call,
// so it needs the control shot (s31 could only say "maybe darker").
const RAIN_P = { q: '?time=0.45', tag: 'dry' };
for (const cfg of [RAIN_P, { q: '?time=0.45&rain=1', tag: 'wet' }]) {
  await load(cfg.q);
  await page.waitForTimeout(1200);
  const p = await page.evaluate(() => {
    const g = window.__game;
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), h: +g.player.heading.toFixed(2) };
  });
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  await freeze();
  await snap(`road_${cfg.tag}`, [p.x - fx * 7 + 2, 2.4, p.z - fz * 7 + 1], [p.x + fx * 5, 0.2, p.z + fz * 5]);
  await thaw();
}
await load('?time=0.45&rain=1');
{
  await page.waitForTimeout(1200);
  const p = await page.evaluate(() => {
    const g = window.__game;
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), h: +g.player.heading.toFixed(2) };
  });
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  await freeze();
  await clearSnap('rain_street', [p.x + fx * 8, 2.0, p.z + fz * 8], 10, { eye: 3.0 });
  await thaw();
}
await load('?time=0.94&rain=1');
{
  await page.waitForTimeout(1200);
  const p = await page.evaluate(() => {
    const g = window.__game;
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), h: +g.player.heading.toFixed(2) };
  });
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  await freeze();
  await clearSnap('rain_night', [p.x + fx * 8, 2.0, p.z + fz * 8], 10, { eye: 3.0 });
  await thaw();
}

// ---------- E. fireworks: freeze on the FIRST burst (sim-time-accurate) ----------
// Wall-clock waits lie in headless (rAF runs 2-4x slow): the fuse hadn't
// burned at 1.05s wall. Poll for the burst object instead.
await load('?time=0.97');
{
  const p = await page.evaluate(() => {
    const g = window.__game;
    g.fireworks.celebrate(g.focus().pos);
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1) };
  });
  const popped = await page.evaluate(() => {
    const g = window.__game;
    // step the fireworks sim deterministically past the fuse (~1.15s)
    for (let i = 0; i < 45 && !g.fireworks.bursts.length; i++) {
      g.fireworks.update(1 / 30, g.player.pos);
    }
    return g.fireworks.bursts.length > 0;
  });
  console.log('burst happened', popped);
  await freeze();
  await snap('fw_pop', [p.x - 16, 4.0, p.z - 16], [p.x + 2, 13, p.z + 2]);
  await page.evaluate(() => {
    const g = window.__game;
    for (let i = 0; i < 22; i++) g.fireworks.update(1 / 30, g.player.pos);
  });
  await snap('fw_bloom', [p.x - 18, 4.5, p.z - 14], [p.x + 2, 13, p.z + 2]);
  await thaw();
}

// ---------- F. carried nit: micro/van rear plate ----------
// Freeze BEFORE reading positions, or the van drives off between read and
// snap (both previous runs lost it this way).
await load('?time=0.5');
await freeze();
{
  const van = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && (v.kind === 'micro' || v.kind === 'van'));
    // traffic-mode vans live on open road lanes; parked ones cluster shoulder-
    // to-shoulder and every orbit pose hits a neighbour's body
    const traffic = list.filter(v => v.mode === 'traffic');
    const pool = traffic.length ? traffic : list;
    return pool.slice(0, 5).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind, mode: v.mode }));
  });
  console.log('vans', JSON.stringify(van));
  if (van.length) {
    // deterministic: teleport a micro onto the empty road (x=0), shoot the
    // rear from fixed open-air poses (parked clusters defeat the orbit
    // picker — every pose raycasts a neighbour's body)
    await page.evaluate(() => {
      const g = window.__game;
      const v = g.vehicles.vehicles.find(v => v && !v.wrecked && (v.kind === 'micro' || v.kind === 'van'));
      if (!v) return false;
      v.pos.set(-2.4, 0, 60);
      v.heading = 0;
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, 0, 0);
      v.mesh.updateMatrixWorld(true);
      return true;
    });
    await snap('van_rear', [-2.4 + 1.4, 1.7, 60 - 5.5], [-2.4, 1.3, 60]);
    await snap('van_rear_tight', [-2.4 + 0.9, 1.5, 60 - 3.4], [-2.4, 1.2, 60]);
  }
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
