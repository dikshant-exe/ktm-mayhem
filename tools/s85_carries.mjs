// s85 carry evidence, all three s84 CARRY items judged fresh:
//  (1) mid-band mounds (foothill front, r 430-600) soft-sage drapery — the new
//      dark giants make the contrast gap visible; judge fresh before touching.
//  (2) gold_body closeup (probe cam 25 m up at -520) reads charcoal-dark; is
//      that view gameplay-reachable? Compare probe vs street-level gold.
//  (3) roofline-accent trims (h-0.28) never re-judged — census + eye level.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4609;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.text().startsWith('BOOTTIME')) console.log(m.text()); });
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const boot = async (time) => {
  await page.goto(`http://localhost:${PORT}/?time=${time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((t) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(30);
    g.dayNight.time = t;
    window.__pump(8);
    window.__setPaused(true);
    console.log('BOOTTIME', g.dayNight.time.toFixed(3), g.dayNight.label);
    g.renderer.render = real;
  }, time);
};
const snap = async (name, ex, ey, ez, tx, ty, tz) => {
  await page.evaluate(([ex, ey, ez, tx, ty, tz]) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(ex, ey, ez);
    cam.lookAt(tx, ty, tz);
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
  }, [ex, ey, ez, tx, ty, tz]);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, errors[0] || ''); errors.length = 0;
};

// ---- part 1: noon — giants + mid-band contrast (carry 1) ----
await boot(0.5);
await snap('s85_noon_street', 0, 1.7, -225, 0, 90, -800);
await snap('s85_noon_midband', 0, 30, -360, 0, 70, -540);
await snap('s85_noon_midband2', 0, 12, -300, 0, 45, -480);
// ---- part 2: gold — probe body vs street-reachable views (carry 2) ----
await boot(0.7);
await snap('s85_gold_body', 0, 25, -520, 0, 70, -830);
await snap('s85_gold_street', 0, 1.7, -225, 0, 90, -800);
await snap('s85_gold_streetend', 0, 1.7, -215, 0, 25, -420);
// ---- part 3: roofline trims (carry 3) ----
await boot(0.5);
const trimCensus = await page.evaluate(() => {
  const g = window.__game;
  const mats = g.city.neonTrimMats;
  const found = [];
  g.scene.traverse((o) => {
    if (!o.isMesh || !o.material || !mats.includes(o.material)) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    found.push({ y: +bb.min.y.toFixed(1), yMax: +bb.max.y.toFixed(1),
      w: +(bb.max.x - bb.min.x).toFixed(1), d: +(bb.max.z - bb.min.z).toFixed(1) });
  });
  return found;
});
console.log('trim census:', JSON.stringify(trimCensus));
await snap('s85_trim_n1', 0, 1.7, -30, 0, 4, -120);
await snap('s85_trim_n2', 46, 1.7, -30, 46, 4, -120);
await snap('s85_trim_e1', -30, 1.7, 0, -120, 4, 0);
await snap('s85_trim_w1', 30, 1.7, 0, 120, 4, 0);
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
