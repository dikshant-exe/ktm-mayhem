// s101 aerial evidence rig — the open carry (5): "city reads as white blocks
// on a tan pancake with a fuzzy rim" (s99_aerial / s99_ring_aerial).
// Root-cause pass 1: shoot the valley floor from 4 camera regimes and own the
// fuzzy rim via layer-hide A/B (probe-tagged ground layers + scrub instances
// + the ridge ShaderMaterial mesh).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4502;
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
const shots = [
  // straight-down over the SE ring corner (the s99_ring_aerial regime)
  { name: 's101_high', ex: 170, ey: 520, ez: 170, tx: 200, ty: 0, tz: 200 },
  // oblique mid — floor between city edge and the foothill front
  { name: 's101_mid', ex: 300, ey: 260, ez: 300, tx: 330, ty: 0, tz: 480 },
  // low oblique from just past the city edge
  { name: 's101_low', ex: 280, ey: 120, ez: 280, tx: 430, ty: 10, tz: 430 },
  // street-regime graze at the city edge (the calibration regime — must not regress)
  { name: 's101_graze', ex: 250, ey: 14, ez: 60, tx: 480, ty: 20, tz: 80 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  await page.evaluate((s) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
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
  console.log('shot', s.name, (errors[0] || '').slice(0, 160)); errors.length = 0;
}
// Ownership A/B: one boot, hide layers, re-shoot the s101_mid pose.
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  const hidden = [];
  g.scene.traverse(o => {
    let own = null;
    if (o.userData && o.userData.probe) own = o.userData.probe;
    else if (o.isInstancedMesh && !o.userData.probe) own = 'inst:' + (o.count || '?');
    else if (o.material && o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.uHazeK) own = 'ridge';
    if (own) { hidden.push([o, own, o.visible]); }
  });
  window.__layers = hidden;
  console.log('layers', hidden.map(h => h[1]).join(','));
});
for (const hide of ['outer', 'macro', 'inst:520', 'ridge']) {
  await page.evaluate((hide) => {
    for (const [o, own] of window.__layers) {
      const m = own === hide || (hide.startsWith('inst:') && own.startsWith('inst:'));
      o.visible = m ? false : o.userData.__vis !== undefined ? o.userData.__vis : true;
    }
  }, hide);
  await page.evaluate((s) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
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
  }, shots[1]);
  await page.screenshot({ path: `shots/s101_mid_no_${hide.replace(':', '_')}.png` });
  console.log('shot mid_no', hide);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
