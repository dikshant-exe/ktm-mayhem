// s84 carry evidence:
//  (1) noon giant body satin-soft at 600-800 m (s82/s83 carry — judge fresh,
//      the buttress term now renders),
//  (2) neon trim bars on generic blocks — find real ones in the LIVE scene
//      and photograph them at eye level (s83 carry: "floating bar where a
//      roofline slices it"; layout randomizes per load, so hunt by census).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4584;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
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
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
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

// ---- part 1: noon + golden giant body (page time 0.5 noon) ----
await boot(0.5);
await snap('s84_noon_street', 0, 1.7, -225, 0, 90, -800);
await snap('s84_noon_body', 0, 25, -520, 0, 70, -830);
await snap('s84_noon_crop', 30, 55, -430, 0, 130, -800);
// trim census + shots at noon while we're here
const trimCensus = await page.evaluate(() => {
  const g = window.__game;
  const mats = g.city.neonTrimMats;
  const found = [];
  g.scene.traverse((o) => {
    if (!o.isMesh || !o.material || !mats.includes(o.material)) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    found.push({ c: [bb.min.x + (bb.max.x - bb.min.x) / 2, bb.min.y, bb.min.z + (bb.max.z - bb.min.z) / 2],
      w: +(bb.max.x - bb.min.x).toFixed(1), d: +(bb.max.z - bb.min.z).toFixed(1), h: +bb.max.y.toFixed(1) });
  });
  return found;
});
console.log('trim census:', JSON.stringify(trimCensus));
// Trims merge into city-wide buckets (census: 4 meshes, w 414-444 m) — no
// per-bar AABB. Hunt visually instead: street-end headings where the s83
// gold_north shot showed the floating purple bar.
await snap('s84_trim_n1', 0, 1.7, -30, 0, 4, -120);
await snap('s84_trim_n2', 46, 1.7, -30, 46, 4, -120);
await snap('s84_trim_e1', -30, 1.7, 0, -120, 4, 0);
await snap('s84_trim_w1', 30, 1.7, 0, 120, 4, 0);

// ---- part 2: golden giant body (time 0.70) ----
await boot(0.7);
await snap('s84_gold_north', 0, 1.7, -30, 0, 90, -800);
await snap('s84_gold_body', 0, 25, -520, 0, 70, -830);
// part 3: golden dusk street (the near-black road carry)
await boot(0.742);
await snap('s84_dusk_street', 44, 1.7, -60, 44, 2.2, -120);
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
