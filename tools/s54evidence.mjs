// s54: fresh-eyes batch over the ANIMAL layer — cows + street dogs judged as
// themselves for the first time since s13/s24 (~30-40 sessions ago).
// Scenes: cow idle close (the Eating/Idle per-frame re-roll suspect), walk
// side view, broadside-across-a-road (the s44 claim), dog close, night
// visibility, gallop pose. Plus code-level probes: clip-switch rate while
// idle, bounding boxes (scale vs traffic), spawn distances from the player.
// Road-corridor rule: camera within ~5m of the road centreline.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4341;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s54_${name}.png` });
  console.log('shot', name);
}

// Clear parked + moving vehicles near a point (s52 rule: camera too).
async function clearVehicles(x, z, r = 30) {
  await page.evaluate(([x, z, r]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (Math.hypot(v.pos.x - x, v.pos.z - z) < r) {
        if (v.mode === 'parked') { v.pos.x += 140; v.mesh.position.copy(v.pos); }
        else { v.pos.x -= 140; v.mesh.position.copy(v.pos); }
      }
    }
  }, [x, z, r]);
}

// --- probe 1: census + geometry --------------------------------------------
await load('?time=0.5');
{
  const p = await page.evaluate(() => {
    const g = window.__game;
    const box = new window.THREE.Box3();
    const cowBoxes = [], dogBoxes = [];
    for (const c of g.cows.cows) {
      box.setFromObject(c.mesh);
      cowBoxes.push({ pos: c.pos.toArray().map(v => +v.toFixed(1)), size: box.getSize(new window.THREE.Vector3()).toArray().map(v => +v.toFixed(2)), rig: c.rig.current, roads: c.mesh.visible });
    }
    for (const d of g.peds.dogs) {
      box.setFromObject(d.model);
      dogBoxes.push({ pos: d.pos.toArray().map(v => +v.toFixed(1)), size: box.getSize(new window.THREE.Vector3()).toArray().map(v => +v.toFixed(2)) });
    }
    const px = g.player.pos;
    const dmin = Math.min(...g.peds.dogs.map(d => Math.hypot(d.pos.x - px.x, d.pos.z - px.z)));
    const cmin = Math.min(...g.cows.cows.map(c => Math.hypot(c.pos.x - px.x, c.pos.z - px.z)));
    return { nCows: g.cows.cows.length, nDogs: g.peds.dogs.length, cowBoxes, dogBoxes, nearestDog: +dmin.toFixed(1), nearestCow: +cmin.toFixed(1) };
  });
  console.log('CENSUS', JSON.stringify(p, null, 1));
}

// --- probe 2: idle clip-switch rate (the per-frame Eating/Idle re-roll) -----
{
  const switches = await page.evaluate(() => {
    const c = window.__game.cows.cows[0];
    c.idleTimer = 8; c.startleTimer = 0; // pin it idle for 6s of sim
    let prev = c.rig.current, n = 0;
    const seq = [];
    for (let i = 0; i < 120; i++) { window.__stepOnce(0.05); if (c.rig.current !== prev) { n++; seq.push(prev + '->' + c.rig.current); prev = c.rig.current; } }
    return { n, seq: seq.slice(0, 8) };
  });
  console.log('IDLE-SWITCHES in 6s:', JSON.stringify(switches));
}

// ============ shot 1: cow close-up, idle (day) ==============================
{
  const c0 = await page.evaluate(() => {
    const g = window.__game;
    const px = g.player.pos;
    const cs = [...g.cows.cows].sort((a, b) => Math.hypot(a.pos.x - px.x, a.pos.z - px.z) - Math.hypot(b.pos.x - px.x, b.pos.z - px.z));
    const c = cs[0];
    c.idleTimer = 4; c.startleTimer = 0; c.rig.play('Eating');
    for (let i = 0; i < 12; i++) window.__stepOnce(0.05); // settle into the pose
    return c.pos.toArray();
  });
  await clearVehicles(c0[0], c0[2]);
  // camera on the nearest road centreline looking at the cow
  const near = (v) => Math.round(v / 46) * 46;
  const cam = await page.evaluate(([cx, cz]) => {
    const g = window.__game;
    // walk the camera back along the road the cow sits on
    return null;
  }, c0);
  await freeze();
  await snap('cow_idle_close', [c0[0] + 2.2, 1.8, c0[2] + 3.4], [c0[0], 1.2, c0[2]], 50);
  await snap('cow_idle_side', [c0[0] + 3.6, 1.6, c0[2]], [c0[0], 1.1, c0[2]], 50);
  await thaw();
}

// ============ shot 2: cow walking, side view (day) ==========================
{
  const c1 = await page.evaluate(() => {
    const g = window.__game;
    const c = g.cows.cows[1];
    c.idleTimer = 0; c.startleTimer = 0; c.rig.play('Walk');
    for (let i = 0; i < 14; i++) window.__stepOnce(0.05); // mid-stride
    return { pos: c.pos.toArray(), heading: +c.heading.toFixed(2) };
  });
  await clearVehicles(c1.pos[0], c1.pos[2]);
  await freeze();
  // side view perpendicular to its heading
  const [x, , z] = c1.pos, h = c1.heading;
  const side = [x + Math.cos(h) * 4.2, 1.6, z - Math.sin(h) * 4.2];
  await snap('cow_walk_side', side, [x, 1.1, z], 50);
  await snap('cow_walk_three_quarter', [side[0] + 2.4, 1.7, side[2] + 3.0], [x, 1.1, z], 50);
  await thaw();
}

// ============ shot 3: gallop (startle) ======================================
{
  const c2 = await page.evaluate(() => {
    const g = window.__game;
    const c = g.cows.cows[2];
    c.startleTimer = 1.2;
    for (let i = 0; i < 6; i++) window.__stepOnce(0.05);
    return c.pos.toArray();
  });
  await clearVehicles(c2[0], c2[2]);
  await freeze();
  await snap('cow_gallop', [c2[0] + 2.6, 1.8, c2[2] + 4.2], [c2[0], 1.2, c2[2]], 50);
  await thaw();
}

// ============ shot 4: dog close-up (day) ====================================
{
  const d0 = await page.evaluate(() => {
    const g = window.__game;
    const d = g.peds.dogs[0];
    d.idleTimer = 3; d.fleeTimer = 0;
    for (let i = 0; i < 10; i++) window.__stepOnce(0.05);
    return d.pos.toArray();
  });
  await clearVehicles(d0[0], d0[2]);
  await freeze();
  await snap('dog_idle_close', [d0[0] + 1.6, 1.1, d0[2] + 2.4], [d0[0], 0.6, d0[2]], 46);
  await snap('dog_walk', [d0[0] + 2.8, 1.0, d0[2]], [d0[0], 0.55, d0[2]], 46);
  await thaw();
}

// ============ shot 5: broadside across a road (the s44 claim) ===============
{
  const b = await page.evaluate(() => {
    const g = window.__game;
    // find a cow sitting close to a road line; note its heading vs road axis
    let best = null;
    for (const c of g.cows.cows) {
      const nx = Math.round(c.pos.x / 46) * 46, nz = Math.round(c.pos.z / 46) * 46;
      const offX = Math.abs(c.pos.x - nx), offZ = Math.abs(c.pos.z - nz);
      const onVert = offX < 6, onHorz = offZ < 6;
      if ((onVert || onHorz) && (!best || Math.min(offX, offZ) < best.off)) {
        best = { pos: c.pos.toArray(), heading: +c.heading.toFixed(2), off: Math.min(offX, offZ), vertRoad: onVert && offZ > offX, id: g.cows.cows.indexOf(c) };
      }
    }
    return best;
  });
  console.log('BROADSIDE CANDIDATE', JSON.stringify(b));
  if (b) {
    await clearVehicles(b.pos[0], b.pos[2]);
    await freeze();
    const [x, , z] = b.pos;
    // view down the road axis toward the cow
    const from = b.vertRoad ? [x, 1.9, z + 16] : [x + 16, 1.9, z];
    await snap('cow_broadside_road', from, [x, 1.1, z], 55);
    await thaw();
  }
}

// ============ shot 6: cow + dog at night ====================================
await load('?time=0.93');
{
  const n = await page.evaluate(() => {
    const g = window.__game;
    const c = g.cows.cows[3], d = g.peds.dogs[1];
    c.idleTimer = 3;
    for (let i = 0; i < 8; i++) window.__stepOnce(0.05);
    return { c: c.pos.toArray(), d: d.pos.toArray() };
  });
  await clearVehicles(n.c[0], n.c[2]);
  await clearVehicles(n.d[0], n.d[2]);
  await freeze();
  await snap('cow_night', [n.c[0] + 2.4, 1.9, n.c[2] + 4.0], [n.c[0], 1.2, n.c[2]], 52);
  await snap('dog_night', [n.d[0] + 1.8, 1.1, n.d[2] + 2.6], [n.d[0], 0.6, n.d[2]], 46);
  await thaw();
}

// ============ shot 7: wide — animals in street context ======================
await load('?time=0.5');
{
  const w = await page.evaluate(() => {
    const g = window.__game;
    const px = g.player.pos;
    const cs = [...g.cows.cows].sort((a, b) => Math.hypot(a.pos.x - px.x, a.pos.z - px.z) - Math.hypot(b.pos.x - px.x, b.pos.z - px.z));
    return cs.slice(0, 3).map(c => c.pos.toArray());
  });
  const cx = w.reduce((s, p) => s + p[0], 0) / w.length, cz = w.reduce((s, p) => s + p[2], 0) / w.length;
  await clearVehicles(cx, cz, 40);
  await freeze();
  await snap('cows_street_wide', [cx + 10, 4.5, cz + 18], [cx, 1.2, cz], 58);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
