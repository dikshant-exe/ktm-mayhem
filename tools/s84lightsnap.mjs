// s84 mini-probe: why did the paused pinned-clock snap render BLACK?
// Dump light state after __snap, and try (a) pause-at-boot vs (b) run-then-pause.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4586;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 200)));
page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  window.__setPaused(true);
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(40);
  g.renderer.render = real;
  g.dayNight.time = 0.742;
  g.dayNight.update(0);
  const d = g.dayNight;
  const lights = { sunI: d.sun.intensity, hemiI: d.hemi.intensity, sunPos: d.sun.position.toArray().map(v => +v.toFixed(1)), visible: [d.sun.visible, d.hemi.visible], target: d.sun.target ? d.sun.target.position.toArray().map(v => +v.toFixed(1)) : null };
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(44, 1.7, -60); cam.lookAt(44, 2.2, -120);
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
  return lights;
});
console.log('LIGHTS:', JSON.stringify(r));
await page.screenshot({ path: 'shots/s84r_minisnap.png' });
console.log('LOGS:', logs.slice(-8).join('\n'));
await browser.close(); server.kill(); process.exit(0);
