// s66: reliable vehicle-isolate rig (the s65c prerequisite).
// Spawns a vehicle, teleports it onto the road centreline (x=0.8 — a road
// centre can never intersect a stall/facade), pauses the sim (step() skipped,
// so a hand-placed camera survives every rAF render), then frames a chosen
// wheel's OUTWARD face head-on from a given distance.
// usage: node tools/s66_wheelrig.mjs [kind] [dist] [out] [side]
//   kind: micro | tempo | car | police | scooter   (default micro)
//   dist: metres from the hub (default 1.8)
//   out:  shot basename (default s66_rig)
//   side: +1 | -1 — which wheel (x sign) and which face to photograph
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4429;
const kind = process.argv[2] || 'micro';
const dist = Number(process.argv[3] || 1.8);
const out = process.argv[4] || 's66_rig';
const side = Number(process.argv[5] || 1);

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const info = await page.evaluate(([kind, side]) => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
  window.__setPaused(true); // freeze the sim — our camera placement survives
  // kill rAF: manual renders only (a live loop re-stamps the camera AND the
  // headless compositor never settles for page.screenshot while it spins)
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;

  const v = window.__spawnKind(kind);
  v.pos.set(0.8, 0, -30);
  v.heading = 0;
  v.mesh.position.set(0.8, 0, -30);
  v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);
  if (v.driver && v.driver.parent) {} // driver rides along, fine

  const wheels = v.mesh.userData.wheels || [];
  let best = null;
  for (const w of wheels) {
    // front-most wheel on the requested x side
    const wp = new g.THREE.Vector3();
    w.getWorldPosition(wp);
    if (Math.sign(wp.x - 0.8) === side && (!best || wp.z > best.wp.z)) best = { w, wp };
  }
  if (!best) return { err: 'no wheel on side ' + side, n: wheels.length };
  return { x: best.wp.x, y: best.wp.y, z: best.wp.z, carName: v.mesh.userData.carName || kind, n: wheels.length };
}, [kind, side]);
if (info.err) { console.log('RIG FAIL', JSON.stringify(info), errors[0] || ''); await browser.close(); server.kill(); process.exit(1); }
console.log('wheel hub', JSON.stringify(info));

// frame the wheel: camera on the same x side as the wheel (outward face),
// hub height, head-on
const snap = async (path, setup, args) => {
  await page.evaluate(setup, args);
  await page.waitForTimeout(120);
  await page.screenshot({ path, timeout: 20000 });
  console.log('shot', path.split('/').pop(), errors[0] || '');
};
await snap(`shots/${out}.png`, ([info, dist, side]) => {
  const g = window.__game;
  const cam = g.camera;
  cam.fov = 40;
  cam.near = 0.05;
  cam.position.set(info.x + side * dist, info.y, info.z);
  cam.lookAt(info.x, info.y, info.z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
}, [info, dist, side]);

// a wider kerbside read too (what a passer-by sees)
if (dist > 3) {
  await snap(`shots/${out}_wide.png`, ([info, dist, side]) => {
    const g = window.__game;
    const cam = g.camera;
    cam.position.set(info.x + side * dist, info.y + 0.5, info.z + 1.2);
    cam.lookAt(info.x, info.y, info.z);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [info, dist, side]);
}

await browser.close(); server.kill(); process.exit(0);
