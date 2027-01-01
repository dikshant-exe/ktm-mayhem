// s101 street regressions: plainAir must leave every grazing view untouched.
// Graze (city edge -> plain), stupa square, Thamel corridor, golden hour —
// compare against the s99 sweep set judged earlier this session.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4505;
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
  // city-edge graze outward (the regime the s88/s89 cuts were tuned in)
  { name: 's101s_graze', time: 0.5, ex: 250, ey: 14, ez: 60, tx: 480, ty: 20, tz: 80 },
  // mountain street view (the s84/s88 front-band verdict camera)
  { name: 's101s_mtn', time: 0.5, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800 },
  // stupa square day
  { name: 's101s_stupa', time: 0.5, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
  // Thamel corridor day
  { name: 's101s_thamel', time: 0.5, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.0, tz: -175 },
  // golden hour (mid-band drape verdict band)
  { name: 's101s_golden', time: 0.70, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -180 },
  // dusk stupa
  { name: 's101s_dusk', time: 0.78, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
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
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
