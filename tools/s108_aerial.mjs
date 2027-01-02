// s108: aerial A/B for the paddy-mosaic flat-cell fix (the s107 "diorama
// dome" carry, re-owned: the facets are the mosaic's Voronoi cells, not the
// dome). Same pose + haze matching as s104_sweep's s104_aerial.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4512;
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
  { name: 's108_aerial', time: 0.5, ex: 0, ey: 520, ez: 0, tx: 0, ty: 0, tz: -90 },
  { name: 's108_aerial_low', time: 0.5, ex: 0, ey: 260, ez: 0, tx: 0, ty: 0, tz: -90 },
  // street-side plain read: the city-edge ground view (mosaic visible past
  // the blocks at grazing) must be unchanged by the plainAir-keyed edit
  { name: 's108_edge_street', time: 0.5, ex: 0, ey: 1.7, ez: -190, tx: 0, ty: 4.0, tz: -320 },
  // the dome-facing cam (ring aerial) — renormalized dome directions must not
  // regress the accepted s106 sky read
  { name: 's108_ring_aerial', time: 0.5, ex: 170, ey: 260, ez: 170, tx: 200, ty: 0, tz: 200 },
];
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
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
    const cam = new g.camera.constructor(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const farT = smooth(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = smooth(camR, 100, 225);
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
