// s76: crowd re-judge after the clothing pool rebalance.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4496;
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
const shots = JSON.parse(`[
  {"name":"s76c_crowd_18m","n":14,"d":18},
  {"name":"s76c_crowd_8m","n":5,"d":8},
  {"name":"s76c_plaza_wide","n":20,"d":26}
]`);
for (const s of shots) {
  await page.evaluate((s) => {
    const g = window.__game;
    const ps = g.peds.peds.slice(0, s.n).map(p => { const w = new g.THREE.Vector3(); (p.model || p.rig && p.rig.root || p.mesh).getWorldPosition(w); return w; });
    const c = new g.THREE.Vector3(); ps.forEach(w => c.add(w)); c.divideScalar(ps.length);
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(c.x + s.d * 0.9, s.d > 12 ? 1.8 : 1.7, c.z + s.d * 0.75);
    cam.lookAt(c.x, 1.2, c.z);
    g.renderer.render(g.scene, cam);
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
