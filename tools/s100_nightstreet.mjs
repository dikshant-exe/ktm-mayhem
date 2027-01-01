// s100 — carry (2) from the s99 sweep: NIGHT STREETS read empty/dark, no
// lamp pools in several street frames. Reproduce on the committed state with
// per-shot state readouts (nightFactor / loadshedding / pool opacity) before
// touching anything. Poses on road lines (roads at (k-5)*46, ROAD_HALF=5).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4601;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const R = k => (k - 5) * 46;
const shots = [
  // the exact s99_night pose that the sweep condemned
  { name: 's100_n_v', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
  // horizontal corridor, night, same block
  { name: 's100_n_h', time: 0.93, ex: -130, ey: 1.7, ez: R(4) - 3.5, tx: -55, ty: 2.0, tz: R(4) - 3.5 },
  // outer ring at night (carry 4 territory, but same lamp question)
  { name: 's100_n_ring', time: 0.93, ex: R(8) + 3.5, ey: 1.7, ez: 140, tx: R(8) + 3.5, ty: 2.2, tz: 205 },
  // straight down the middle of a road so pools line up ahead
  { name: 's100_n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  // mid-block stretch: stand next to a mid-block lamp
  { name: 's100_n_midlamp', time: 0.93, ex: R(4) + 3.0, ey: 1.6, ez: -126.5, tx: R(4) + 3.0, ty: 3.0, tz: -146 },
  // stupa square at night (carry 3: dome reads as a black blob)
  { name: 's100_n_stupa', time: 0.93, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999; // take loadshedding out of the equation
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  if (s.code) await page.evaluate(s.code);
  const diag = await page.evaluate((s) => {
    const g = window.__game;
    const lp = g.city.lampPoolMat;
    // find the street-lamp pools instanced mesh in the scene graph
    let poolsMesh = null, polesMesh = null;
    g.scene.traverse(o => {
      if (o.isInstancedMesh && o.material === lp) poolsMesh = o;
      if (o.isInstancedMesh && o.geometry && o.geometry.userData && o.geometry.userData.lampPole) polesMesh = o;
    });
    return {
      night: g.dayNight.nightFactor, powerOn: g.dayNight.powerOn, shed: g.dayNight.loadshedding,
      poolOpacity: lp ? lp.opacity : null,
      poolsCount: poolsMesh ? poolsMesh.count : null,
      poolsBounding: poolsMesh && poolsMesh.boundingSphere ? poolsMesh.boundingSphere.radius : 'null',
      poolsVisible: poolsMesh ? poolsMesh.visible : null,
    };
  }, s);
  await page.evaluate((s) => {
    const p = s;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, JSON.stringify(diag), (errors[0] || '').slice(0, 160)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
