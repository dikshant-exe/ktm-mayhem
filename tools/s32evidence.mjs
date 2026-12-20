// s32 fresh-eyes batch: scenes NEVER judged as themselves in 31 sessions.
//   A. Street trees (Quaternius instanced) close, day + dawn — placed in
//      non-Thamel blocks, never judged up close (treeprobe was a crash hunt).
//   B. Market stall + VENDOR close-up (posed human vendors never judged).
//   C. Big Kenney vehicles (truck / ambulance / garbage-truck) at street
//      level — only ever judged in the flat carview lineup.
//   D. Drift skid smoke mid-drift (only ever judged as a DoubleSide fix).
//   E. Spike-strip puncture aftermath — handling-only (no visual); confirm
//      what the player actually sees.
//   F. Chase camera in a narrow Thamel canyon — boom-occlusion clip judged.
// Harness traps respected: road-centre coords only, freeze rAF before
// deterministic sim manipulation, loadshedding pinned for night shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4245;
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s32_${name}.png` });
  console.log('shot', name);
}

// ---------- A. street trees ----------
await load('?time=0.5');
{
  const spot = await page.evaluate(() => {
    const g = window.__game;
    const found = [];
    g.scene.traverse((o) => {
      if (!o.isInstancedMesh || o.count < 4) return;
      o.geometry.computeBoundingBox();
      const h = o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y;
      if (h < 3) return; // trees are ~7m; traffic-light / lamp parts are small
      for (let i = 0; i < Math.min(o.count, 200); i++) {
        const m = new g.THREE.Matrix4();
        o.getMatrixAt(i, m);
        const p = new g.THREE.Vector3();
        m.decompose(p, new g.THREE.Quaternion(), new g.THREE.Vector3());
        found.push([+p.x.toFixed(1), +p.z.toFixed(1)]);
      }
    });
    // pick a tree near a road line so the camera has a legal vantage
    const onRoad = (v) => Math.abs(v - Math.round(v / 46) * 46) < 4;
    return found.find(([x, z]) => onRoad(x) || onRoad(z)) || found[0] || null;
  });
  console.log('tree', JSON.stringify(spot));
  if (spot) {
    await freeze();
    const [x, z] = spot;
    await snap('tree_day', [x + 9, 2.0, z + 13], [x, 2.5, z]);
    await snap('tree_day_close', [x + 4.5, 1.7, z + 7], [x, 3.2, z]);
    await thaw();
  }
}

// ---------- B. market stall + vendor ----------
await load('?time=0.5');
{
  const stall = await page.evaluate(() => {
    const g = window.__game;
    const groups = g.market?.groups || [];
    if (!groups.length) return null;
    // a stall whose group position is near a road line (legal camera vantage)
    const onRoad = (v) => Math.abs(v - Math.round(v / 46) * 46) < 6;
    const cand = groups.map(gr => {
      const p = new g.THREE.Vector3(); gr.getWorldPosition(p);
      return [p.x, p.z];
    });
    return cand.find(([x, z]) => onRoad(x) || onRoad(z)) || cand[0] || null;
  });
  console.log('stall', JSON.stringify(stall));
  if (stall) {
    const [x, z] = stall;
    await freeze();
    await snap('stall_vendor_day', [x + 3.4, 1.6, z + 9], [x, 1.3, z]);
    await thaw();
    // night bulbs — s31 lesson: headless runs ~0.3fps, a 300ms wait produced
    // ZERO rendered frames and a byte-identical "night" shot. Wait for real
    // rendered frames via the __frameN hook instead.
    await page.evaluate(() => { window.__game.dayNight.time = 0.97; window.__game.dayNight.loadshedding = false; });
    {
      const n0 = await page.evaluate(() => window.__frameN || 0);
      await page.waitForFunction(n => window.__frameN >= n + 3, n0 + 3, { timeout: 30000 }).catch(() => console.log('frame wait timeout'));
    }
    await freeze();
    await snap('stall_vendor_night', [x + 3.4, 1.6, z + 9], [x, 1.3, z]);
    await thaw();
  }
}

// ---------- C. big vehicles at street level ----------
await load('?time=0.5');
{
  const bigs = await page.evaluate(() => {
    const g = window.__game;
    const want = ['truck', 'ambulance', 'garbage-truck'];
    const out = {};
    for (const v of g.vehicles.vehicles) {
      // model name, not kind — every big van is kind 'micro'
      const k = (v.mesh?.userData?.carName || '').toLowerCase();
      const hit = want.find(w => k === w);
      if (hit && !out[hit]) out[hit] = [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.heading.toFixed(2), v.mode];
    }
    return out;
  });
  console.log('bigs', JSON.stringify(bigs));
  await freeze();
  for (const [kind, p] of Object.entries(bigs)) {
    const [x, z, h] = p;
    // camera offset perpendicular-ish to heading for a 3/4 view
    const px = x + Math.cos(h) * 8 + Math.sin(h) * 4;
    const pz = z - Math.sin(h) * 8 + Math.cos(h) * 4;
    await snap(`big_${kind}`, [px, 2.2, pz], [x, 1.1, z]);
  }
  await thaw();
}

// ---------- D. drift skid smoke (deterministic emit) ----------
await load('?time=0.5');
{
  await freeze();
  await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    const v = g.state.vehicle;
    v.pos.set(0, 0, -60);           // empty road centre x=0
    v.heading = Math.PI / 2;        // facing +X
    v.vel.set(14, 0, 0);
    // emit the exact drift puff the game emits (vehicles.js updatePlayer)
    const fwd = v.forward;
    for (let i = 0; i < 10; i++) {
      const back = fwd.clone().multiplyScalar(-0.8 - i * 0.7).add(v.pos);
      g.vehicles.smoke ? g.vehicles.smoke.emit(back, v.vel) : null;
    }
    window.__smokePool = null;
    // find the smoke pool via a probe emit through vehicles system: fall back
    // to stepping any pool update through explosions? Not needed — the pool
    // updates in the rAF loop; we froze it. Step it manually:
    let stepped = false;
    g.scene.traverse((o) => {
      if (o.isPoints || o.isMesh) { /* pools are private; step via exports */ }
    });
    return { ok: true };
  });
  // The SmokePool isn't on __game; step time forward by thawing briefly so
  // the pool ages + billboards track, then freeze and shoot.
  await thaw();
  await page.waitForTimeout(400);
  await freeze();
  const pose = await page.evaluate(() => {
    const g = window.__game;
    const v = g.state.vehicle;
    return [v.pos.x, v.pos.z, +v.heading.toFixed(2)];
  });
  await snap('drift_smoke', [pose[0] + 6, 2.4, pose[1] + 9], [pose[0] - 2, 0.8, pose[1]]);
  await thaw();
}

// ---------- E. puncture aftermath ----------
await load('?time=0.5');
{
  await freeze();
  const info = await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    const v = g.state.vehicle;
    v.pos.set(0, 0, -40);
    v.heading = 0;
    v.puncture = 6; // exactly what police.js does on a spike hit
    const toast = document.querySelector('#toast');
    return { puncture: v.puncture, toastShown: !!toast && toast.textContent, meshRot: v.mesh.rotation.z };
  });
  console.log('puncture', JSON.stringify(info));
  await snap('puncture_aftermath', [5, 2.2, -32], [0, 1.0, -40]);
  await thaw();
}

// ---------- F. chase camera in a narrow canyon (live, on foot) ----------
await load('?time=0.5');
{
  // teleport the on-foot hero into the middle of a central Thamel street and
  // let the LIVE chase cam settle (headless slow-mo needs ~8-10s real)
  const pose = await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(0, 0, -10); // centre of a Thamel street
    return true;
  });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: 'shots/s32_canyon_live.png' });
  console.log('shot canyon_live');
}

// ---------- G. dawn crowd + trees ----------
await load('?time=0.27');
{
  const spot = await page.evaluate(() => {
    const g = window.__game;
    const found = [];
    g.scene.traverse((o) => {
      if (!o.isInstancedMesh || o.count < 4) return;
      o.geometry.computeBoundingBox();
      const h = o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y;
      if (h < 3) return;
      for (let i = 0; i < Math.min(o.count, 200); i++) {
        const m = new g.THREE.Matrix4();
        o.getMatrixAt(i, m);
        const p = new g.THREE.Vector3();
        m.decompose(p, new g.THREE.Quaternion(), new g.THREE.Vector3());
        found.push([+p.x.toFixed(1), +p.z.toFixed(1)]);
      }
    });
    const onRoad = (v) => Math.abs(v - Math.round(v / 46) * 46) < 4;
    return found.find(([x, z]) => onRoad(x) || onRoad(z)) || found[0] || null;
  });
  if (spot) {
    const [x, z] = spot;
    await freeze();
    await snap('dawn_tree_crowd', [x + 11, 2.2, z + 15], [x, 2.5, z]);
    await thaw();
  }
}

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
