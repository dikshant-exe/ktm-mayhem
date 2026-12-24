// s54 verify: (1) idle twitch gone, (2) cow nose clearance probe + shot,
// (3) dog wall-penetration probe, (4) corridor-safe dog_night + street_wide
// re-shots, (5) dog face/side close-up.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4342;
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
  await page.screenshot({ path: `shots/s54v_${name}.png` });
  console.log('shot', name);
}

// nearest road centreline to a point (roads are on 46m multiples)
const nearRoad = (v) => Math.round(v / 46) * 46;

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

// ===== V1: idle twitch fix ==================================================
await load('?time=0.5');
{
  const r = await page.evaluate(() => {
    const c = window.__game.cows.cows[0];
    c.idleTimer = 8; c.startleTimer = 0;
    let prev = c.rig.current, n = 0;
    for (let i = 0; i < 120; i++) { window.__stepOnce(0.05); if (c.rig.current !== prev) { n++; prev = c.rig.current; } }
    return { n, clip: c.rig.current };
  });
  console.log('V1 IDLE-SWITCHES in 6s (was 49):', JSON.stringify(r), r.n <= 2 ? 'PASS' : 'FAIL');
}

// ===== V2: cow nose clearance vs facades ====================================
{
  // put a cow on a road walking ALONG it toward a junction; measure nose
  // distance to the nearest obstacle box over 8s of wandering
  const r = await page.evaluate(() => {
    const g = window.__game;
    const c = g.cows.cows[1];
    // find a vertical road with blocks flanking: road x=0, put cow at z=-60
    c.pos.set(-3.5, 0, -60); c.heading = 0; // walk +z along road x=0-ish
    c.idleTimer = 0; c.startleTimer = 0; c._idleClip = null;
    // grab obstacles near the corridor
    const obs = g.city.obstacles.filter(o => Math.abs(o.x) < 12 || Math.abs(o.z) < 12);
    let minNose = 1e9, minAt = null;
    const nose = new window.THREE.Vector3();
    const tmp = new window.THREE.Box3();
    for (let i = 0; i < 200; i++) {
      window.__stepOnce(0.05);
      tmp.setFromObject(c.mesh);
      // nose = the mesh edge furthest along its heading; approximate with
      // the 4 bbox corners in plan + heading projection
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        nose.set(c.pos.x + sx * 0.6, 0, c.pos.z + sz * 0.6);
        for (const o of obs) {
          const px = Math.abs(nose.x - o.x) - o.hw;
          const pz = Math.abs(nose.z - o.z) - o.hz;
          const d = Math.max(px, pz);
          if (d < minNose) { minNose = d; minAt = c.pos.toArray().map(v => +v.toFixed(1)); }
        }
      }
    }
    return { minNose: +minNose.toFixed(2), minAt };
  });
  console.log('V2 COW NOSE CLEARANCE over 10s wander (neg = inside facade):', JSON.stringify(r), r.minNose > -0.25 ? 'PASS' : 'FAIL');
}

// ===== V3: dog wall penetration =============================================
{
  const r = await page.evaluate(() => {
    const g = window.__game;
    const d = g.peds.dogs[0];
    d.pos.set(-3.0, 0, -60); d.heading = 0; d.idleTimer = 0; d.fleeTimer = 0;
    const obs = g.city.obstacles.filter(o => Math.abs(o.x) < 12 || Math.abs(o.z) < 12);
    let minDepth = 0, minAt = null;
    for (let i = 0; i < 200; i++) {
      window.__stepOnce(0.05);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const nx = d.pos.x + sx * 0.4, nz = d.pos.z + sz * 0.4;
        for (const o of obs) {
          const px = Math.abs(nx - o.x) - o.hw;
          const pz = Math.abs(nz - o.z) - o.hz;
          const depth = Math.max(px, pz);
          if (depth < minDepth) { minDepth = depth; minAt = d.pos.toArray().map(v => +v.toFixed(1)); }
        }
      }
    }
    return { worstPenetration: +minDepth.toFixed(2), minAt };
  });
  console.log('V3 DOG WALL PENETRATION over 10s (neg = inside):', JSON.stringify(r), r.worstPenetration > -0.2 ? 'PASS' : 'FAIL');
}

// ===== V4: dog face close-up + walk =========================================
{
  const d0 = await page.evaluate(() => {
    const g = window.__game;
    const d = g.peds.dogs[0];
    d.pos.set(2.0, 0, -28); d.heading = Math.PI; // face -z (toward camera)
    d.idleTimer = 3; d.fleeTimer = 0;
    for (let i = 0; i < 10; i++) window.__stepOnce(0.05);
    return d.pos.toArray();
  });
  await clearVehicles(d0[0], d0[2]);
  await freeze();
  await snap('dog_face_front', [d0[0], 1.0, d0[2] + 2.2], [d0[0], 0.55, d0[2]], 44);
  await snap('dog_side', [d0[0] + 2.6, 0.9, d0[2]], [d0[0], 0.5, d0[2]], 46);
  await thaw();
}

// ===== V5: dog night (corridor-safe) ========================================
await load('?time=0.93');
{
  const d = await page.evaluate(() => {
    const g = window.__game;
    const dog = g.peds.dogs[1];
    // place the dog on a road centreline so a corridor camera is valid
    dog.pos.set(2.0, 0, -46); dog.heading = Math.PI / 2;
    dog.idleTimer = 3;
    for (let i = 0; i < 8; i++) window.__stepOnce(0.05);
    return dog.pos.toArray();
  });
  await clearVehicles(d[0], d[2]);
  await freeze();
  await snap('dog_night2', [d[0] + 3.4, 1.4, d[2]], [d[0], 0.6, d[2]], 50);
  await thaw();
}

// ===== V6: cows street wide (corridor-safe) =================================
await load('?time=0.5');
{
  const c = await page.evaluate(() => {
    const g = window.__game;
    const cow = g.cows.cows[0];
    // two cows on the road x=0 corridor, one lying pose = Eating, one walking
    cow.pos.set(-3.0, 0, -92); cow.heading = 0.4; cow.idleTimer = 4; cow.startleTimer = 0;
    cow._idleClip = 'Eating'; cow.rig.play('Eating');
    const c2 = g.cows.cows[1];
    c2.pos.set(2.5, 0, -70); c2.heading = Math.PI + 0.3; c2.idleTimer = 0; c2.startleTimer = 0;
    c2.rig.play('Walk');
    for (let i = 0; i < 14; i++) window.__stepOnce(0.05);
    return [cow.pos.toArray(), c2.pos.toArray()];
  });
  await clearVehicles(0, -80, 40);
  await freeze();
  await snap('cows_street_wide2', [0, 2.1, -56], [-1, 1.1, -84], 58);
  await thaw();
}

// ===== V7: idle cow eating shot (the fixed per-stretch clip) ================
await load('?time=0.5');
{
  const c = await page.evaluate(() => {
    const g = window.__game;
    const cow = g.cows.cows[2];
    cow.pos.set(-2.0, 0, -92); cow.heading = 0.9; cow.idleTimer = 5; cow.startleTimer = 0;
    cow._idleClip = null; // let it choose naturally
    for (let i = 0; i < 30; i++) window.__stepOnce(0.05);
    return { pos: cow.pos.toArray(), clip: cow.rig.current };
  });
  console.log('V7 chosen clip:', c.clip);
  await clearVehicles(c.pos[0], c.pos[2]);
  await freeze();
  await snap('cow_eating', [c.pos[0] + 2.6, 1.6, c.pos[2] + 3.6], [c.pos[0], 1.0, c.pos[2]], 50);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
