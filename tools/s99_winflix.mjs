// s99 verify: night-window variety + emissive alignment. Night street poses
// matching the sweep offenders + a day regression check (emissiveIntensity
// must stay 0 in daylight — the s13 bug class).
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
  { name: 's99win_night_street', time: 0.93, ex: -88.5, ey: 1.7, ez: -110, tx: -88.5, ty: 2.0, tz: -175 },
  { name: 's99win_shopnight', time: 0.90, ex: -72, ey: 1.6, ez: -110, tx: -85, ty: 1.6, tz: -140 },
  { name: 's99win_night_far', time: 0.93, ex: 0, ey: 60, ez: 60, tx: -115, ty: 8, tz: -115 },
  { name: 's99win_day_check', time: 0.5, ex: -88.5, ey: 1.7, ez: -110, tx: -88.5, ty: 2.0, tz: -175 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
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
  const info = await page.evaluate((s) => {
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
    // dial check: report the live window emissive intensity
    let ei = null; for (const m of g.city.buildingMats) { ei = m.emissiveIntensity; break; }
    g.renderer.render(g.scene, cam);
    return ei;
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, 'emissiveIntensity=' + info, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
