// s79l: detached camera WITH correctly-matched haze uniforms (replicating
// main.js per-frame formulas for the pose) — the honest mountain view.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4489;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const POSES = [
  { name: 'street_day', time: 0.5, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 40, tz: -700 },
  { name: 'street_golden', time: 0.70, ex: -150, ey: 1.7, ez: -180, tx: -400, ty: 60, tz: -600 },
  { name: 'street_dusk', time: 0.78, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 40, tz: -700 },
  { name: 'edge_day', time: 0.5, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 60, tz: -800 },
  { name: 'high_day', time: 0.5, ex: 0, ey: 120, ez: -100, tx: 0, ty: 40, tz: -700 },
  { name: 'closeup_day', time: 0.5, ex: 0, ey: 220, ez: -500, tx: 0, ty: 260, tz: -950 },
];
for (const p of POSES) {
  await page.goto(`http://localhost:${PORT}/?time=${p.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(40);
    g.renderer.render = real;
  });
  await page.evaluate((p) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    // replicate main.js haze uniform formulas for THIS pose
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, p);
  await page.screenshot({ path: `shots/s79l_${p.name}.png` });
  console.log(p.name, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
