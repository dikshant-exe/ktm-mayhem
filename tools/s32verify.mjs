// s32 verify pass: re-judge the fixes with clear-line cameras and
// deterministic lighting (rAF is unreliable headless — drive step() directly).
//   1. stall rear day + night (clearSnap picker, night via __stepOnce)
//   2. noon street-level ridge gap (foot-dust fix)
//   3. junction zebra close-up (bloom fix)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4250', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
async function load(q) {
  await page.goto(`http://localhost:4250/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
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
  await page.screenshot({ path: `shots/s32v_${name}.png` });
  console.log('shot', name);
}
async function clearSnap(name, to, dist, opts = {}, tag = 's32v') {
  const picked = await page.evaluate(([to, dist, opts]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster();
    g.scene.updateMatrixWorld(true);
    const meshes = [];
    g.scene.traverse((o) => {
      // INCLUDE skinned meshes — the s30 list skipped them and vendor
      // figures engulfed the "clear" poses
      if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o);
    });
    const target = new g.THREE.Vector3(...to);
    for (const az of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, 0.1, -3.0]) {
      for (const y of [opts.eye ?? 1.8, 2.6, 4.0]) {
        const from = new g.THREE.Vector3(target.x + Math.sin(az) * dist, y, target.z + Math.cos(az) * dist);
        if (from.y < 1.2) continue;
        const dir = new g.THREE.Vector3().subVectors(target, from);
        ray.set(from, dir.normalize());
        ray.far = dir.length() - 0.8;
        let hits;
        try { hits = ray.intersectObjects(meshes, false); } catch (e) { continue; }
        if (hits && !hits.length) return { from: [from.x, from.y, from.z], az, y };
      }
    }
    return null;
  }, [to, dist, opts]);
  if (!picked) { console.log('no clear pose for', name); return false; }
  await snap(name, picked.from, to);
  return true;
}

// ---------- 1. stall rear day + night ----------
await load('?time=0.5');
{
  const stall = await page.evaluate(() => {
    const g = window.__game;
    const groups = g.market?.groups || [];
    if (!groups.length) return null;
    const onRoad = (v) => Math.abs(v - Math.round(v / 46) * 46) < 6;
    const cand = groups.map(gr => { const p = new g.THREE.Vector3(); gr.getWorldPosition(p); return [p.x, p.z]; });
    return cand.find(([x, z]) => onRoad(x) || onRoad(z)) || cand[0] || null;
  });
  console.log('stall', JSON.stringify(stall));
  if (stall) {
    const [x, z] = stall;
    await freeze();
    // deterministic vantage: stall (-6.6,12.2) rot=0 has its rear plane at
    // z-1.155 facing -Z — shoot straight-on from 4.2m south on the same x
    // (plaza paving, nothing between). clearSnap keeps landing inside trees.
    const tx = -6.6, tz = 12.2 - 1.155;
    await snap('stall_day', [tx, 1.7, tz - 4.2], [tx, 1.4, tz]);
    // deterministic night: step the sim directly (rAF unreliable headless)
    await page.evaluate(() => {
      const g = window.__game;
      g.dayNight.time = 0.97; g.dayNight.loadshedding = false;
      for (let i = 0; i < 8; i++) window.__stepOnce(1 / 30);
    });
    await snap('stall_night', [tx, 1.7, tz - 4.2], [tx, 1.4, tz]);
    await thaw();
  }
}

// ---------- 2. noon street-level ridge gap ----------
await load('?time=0.5');
{
  await freeze();
  // heading where the gap showed the dark wall in s32_tree_day (SW from plaza)
  await snap('ridge_street', [0, 2.0, 8], [-2, 26, 380]);
  // A/B: same vantage pre-fix behaviour can be compared against shots/s32_tree_day.png
  await thaw();
}

// ---------- 3. junction zebra ----------
await load('?time=0.5');
{
  await freeze();
  await snap('zebra_junction', [0, 2.4, 34], [0, 0.6, 46]);
  await snap('zebra_wide', [0, 3.2, 30], [0, 0.2, 46]);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
