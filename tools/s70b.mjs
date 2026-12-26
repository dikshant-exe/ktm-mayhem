// s70b: the s70 parked-cruiser noon close-up that got eaten (frozen frame,
// NO trailing liveFrame so the frozen render is the last presented frame).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4479;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const cam = new (g.camera.constructor)(50, 16 / 9, 0.05, 4000);
  const v = g.vehicles.vehicles.find(v => v.kind === 'police' && v.mode === 'parked');
  const fwd = { x: Math.sin(v.heading), z: Math.cos(v.heading) };
  cam.position.set(v.pos.x + fwd.x * 5.4 + fwd.z * 2.4, 1.5, v.pos.z + fwd.z * 5.4 - fwd.x * 2.4);
  cam.lookAt(v.pos.x, 0.85, v.pos.z);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s70b_cop_parked_noon.png', timeout: 20000 });
console.log('shot done', errors[0] || '');
await browser.close(); server.kill(); process.exit(0);
