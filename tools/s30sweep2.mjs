// s30 grey-slab sweep, clear-line edition: glancing corner views from
// road-centre poses (roads at multiples of 46). Looking for the s25 sighting:
// a grey slab box with a saturated red slab top at a corner.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4236', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
async function load(q) {
  await page.goto(`http://localhost:4236/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function clearSnap(name, to, dist = 9, eye = 2.2) {
  const picked = await page.evaluate(([to, dist, eye]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster();
    g.scene.updateMatrixWorld(true);
    const meshes = [];
    g.scene.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o);
    });
    const target = new g.THREE.Vector3(...to);
    const cands = [];
    for (const az of [0.35, -0.35, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0, 2.6, -2.6, 0.05, -3.05]) {
      for (const y of [eye, eye + 0.8, eye + 2.0]) cands.push([az, y]);
    }
    const dir = new g.THREE.Vector3();
    for (const [az, y] of cands) {
      const from = new g.THREE.Vector3(target.x + Math.sin(az) * dist, y, target.z + Math.cos(az) * dist);
      if (from.y < 1.2) continue;
      dir.subVectors(target, from);
      const d = dir.length();
      ray.set(from, dir.normalize());
      ray.far = d - 0.8;
      let hits;
      try { hits = ray.intersectObjects(meshes, false); } catch (e) { continue; }
      if (hits && !hits.length) return [from.x, from.y, from.z];
    }
    return null;
  }, [to, dist, eye]);
  if (!picked) { console.log('no pose', name); return; }
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [picked, to]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s30_${name}.png`, timeout: 90000 });
  console.log('shot', name);
}
await load('?time=0.5');
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
// junction corners: aim slightly above ground at each corner kerb, from the
// junction mouth — the kind of glancing view where the slab was spotted
const corners = [
  [[46, 1.0, -46], 'c_ne'], [[-46, 1.0, -46], 'c_nw'],
  [[46, 1.0, 46], 'c_se'], [[-46, 1.0, 46], 'c_sw'],
  [[92, 1.0, -46], 'c_ne2'], [[-92, 1.0, 46], 'c_sw2'],
  [[46, 1.0, 92], 'c_se2'], [[-46, 1.0, -92], 'c_nw2'],
];
let i = 0;
for (const [t, label] of corners) {
  await clearSnap(`gsweep${i}_${label}`, t, 10, 2.2);
  i++;
}
await browser.close(); server.kill(); process.exit(0);
