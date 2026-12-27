// s74 v3: attribute the AERIAL POLKA blobs via userData.probe tags.
// Uses the GAME camera + double __applyFog (s46 lesson: throwaway cameras
// silently skip height-dependent fog/haze uniforms -> invalid fog-blob
// evidence).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4496;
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
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  const L = { groundtex: null, macro: null, outer: null, ridge: (g.ridgefield && g.ridgefield.mesh) || null };
  g.scene.traverse(o => { if (o.userData && o.userData.probe in L) L[o.userData.probe] = o; });
  window.__L = L;
});
const variants = [
  { name: 's74b_aerial_base', hide: [], pose: [0, 430, 0, 0, 0, -80] },
  { name: 's74b_street_day', hide: [], pose: [0, 1.7, -8, 0, 2.0, -60] },
  { name: 's74b_edge_ground', hide: [], pose: [0, 1.7, -225, 0, 4, -320] },
];
for (const v of variants) {
  await page.evaluate((v) => {
    const g = window.__game;
    const L = window.__L;
    const hide = v.hide;
    for (const k of ['groundtex', 'macro', 'outer', 'ridge']) if (L[k]) L[k].visible = !hide.includes(k);
    const p = v.pose;
    g.camera.fov = 55;
    g.camera.position.set(p[0], p[1], p[2]);
    g.camera.lookAt(p[3], p[4], p[5]);
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, v);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${v.name}.png`, timeout: 120000 });
  console.log('shot', v.name, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
