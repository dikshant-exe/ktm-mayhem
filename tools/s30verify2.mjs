// s30 verify 2: lamp head close-ups + tempo side, with a CLEAR-LINE camera
// picker — cast from candidate camera poses to the target and pick the first
// unobstructed one (kills the engulfed-camera trap that ate 3 shots today).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4235', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
async function load(q) {
  await page.goto(`http://localhost:4235/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
// orbit candidates around `to`, choose the first with a clear line
async function clearSnap(name, to, dist = 6, opts = {}) {
  const picked = await page.evaluate(([to, dist, opts]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster();
    g.scene.updateMatrixWorld(true);
    // some scene objects break raycast (null matrixWorld inside a child
    // raycast) — raycast a flat list of plain meshes only, try/catch guarded
    const meshes = [];
    g.scene.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o);
    });
    const target = new g.THREE.Vector3(...to);
    const cands = [];
    for (const az of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, 0.1, -3.0]) {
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
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [picked.from, to]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s30_${name}.png`, timeout: 90000 });
  console.log('shot', name, 'az', picked.az.toFixed(2), 'y', picked.y);
  return true;
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---- lamp head: day + night, clear-line ----
await load('?time=0.5');
{
  const lx = 46 + 5.3, lz = 46 + 5.3;
  await freeze();
  await clearSnap('lamp3_day', [lx - 0.5, 5.15, lz], 7.5, { eye: 2.0 });
  await thaw();
}
await load('?time=0.97');
{
  const lx = 46 + 5.3, lz = 46 + 5.3;
  await freeze();
  await clearSnap('lamp3_night', [lx - 0.5, 5.15, lz], 7.5, { eye: 2.0 });
  await thaw();
}

// ---- tempo side: pick a tempo, clear-line side pose ----
await load('?time=0.5');
{
  const tempos = await page.evaluate(() => {
    const g = window.__game;
    return (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind === 'tempo')
      .map(v => ({ x: v.pos.x, z: v.pos.z, h: v.heading }));
  });
  // farthest from the plaza (stall trap)
  tempos.sort((a, b) => (b.x * b.x + b.z * b.z) - (a.x * a.x + a.z * a.z));
  const c = tempos[0];
  console.log('tempo', JSON.stringify(c));
  await freeze();
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  // side = perpendicular to forward
  const ok = await clearSnap('tempo_side2', [c.x, 1.0, c.z], 6, { eye: 1.5 });
  // rotate candidates to favour the true side: try explicit side pose too
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [[c.x - fz * 6, 1.5, c.z + fx * 6], [c.x, 1.0, c.z]]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'shots/s30_tempo_side3.png', timeout: 90000 });
  console.log('shot tempo_side3 (explicit side)');
  await thaw();
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
