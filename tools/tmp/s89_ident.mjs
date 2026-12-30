// s89: identify the dark bottom-band owner at the aerial cam — hide one
// plain-layer probe at a time (the s74 method).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4498;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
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
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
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
  window.__pump(30);
  window.__setPaused(false);
  g.dayNight.time = 10.5 / 24;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  const L = { groundtex: null, macro: null, outer: null, ridge: (g.ridgefield && g.ridgefield.mesh) || null };
  g.scene.traverse(o => { if (o.userData && o.userData.probe in L) L[o.userData.probe] = o; });
  window.__L = L;
  // aerial cam + the s87 haze cancel
  const u = g.sky.field.uniforms;
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  u.uHazeAnchor.value = 520; u.uHazeBase.value = 30;
  window.__cam = () => {
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
  };
});
const variants = [
  { name: 's89id_base', hide: [] },
  { name: 's89id_no_outer', hide: ['outer'] },
  { name: 's89id_no_ground', hide: ['groundtex', 'macro'] },
  { name: 's89id_no_ridge', hide: ['ridge'] },
];
for (const v of variants) {
  await page.evaluate((v) => {
    const g = window.__game;
    const L = window.__L;
    for (const k of ['groundtex', 'macro', 'outer', 'ridge']) if (L[k]) L[k].visible = !v.hide.includes(k);
    window.__cam();
    window.__pump(2);
  }, v);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${v.name}.png`, timeout: 120000 });
  console.log('shot', v.name, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
