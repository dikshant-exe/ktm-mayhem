// s104: fresh mountain sweep — judge the current read before touching anything.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4514;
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
  // the classic mountain pose (north wall, noon)
  { name: 's104_mtn_noon', time: 0.5, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800 },
  // boot default morning
  { name: 's104_mtn_boot', time: 0.32, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800 },
  // golden hour
  { name: 's104_mtn_golden', time: 0.70, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800 },
  // aerial over the plain looking at the giant band
  { name: 's104_mtn_aerial', time: 0.5, ex: 0, ey: 240, ez: 0, tx: 0, ty: 60, tz: -800 },
  // oblique from east ring road
  { name: 's104_mtn_east', time: 0.5, ex: 236, ey: 1.7, ez: 0, tx: 800, ty: 110, tz: -100 },
  // street with mountains over the roofline (stupa sq, noon)
  { name: 's104_mtn_stupa', time: 0.5, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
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
    const g = window.__game;
    const T = g.THREE;
    const cam = new T.PerspectiveCamera(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const farT = T.MathUtils.smoothstep(cam.position.y, 30, 300);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, (errors[0] || '').slice(0, 160)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
