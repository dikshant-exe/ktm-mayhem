// s72b probe: same pose as the sweep tempo shot, but project the tempo into
// screen space at render time and list ALL tempos in the scene.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4496;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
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
  g.monsoon.timer = 99999; g.police.wanted = 0;
  const v = window.__spawnKind('tempo');
  v.parkAt(new g.THREE.Vector3(43.8, 0, 10), 0);
});
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const out = await page.evaluate(() => {
  const g = window.__game;
  const tempos = g.vehicles.vehicles
    .filter(o => o.kind === 'tempo')
    .map(o => ({ mode: o.mode, p: o.pos.toArray().map(n => +n.toFixed(1)), mesh: o.mesh.position.toArray().map(n => +n.toFixed(1)) }));
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(49.5, 1.6, 10);
  cam.lookAt(43.8, 1.0, 10);
  cam.updateMatrixWorld(true);
  window.__applyFog(g.dayNight.time);
  const v = g.vehicles.vehicles[g.vehicles.vehicles.length - 1];
  const ndc = v.mesh.position.clone().project(cam);
  const dist = v.mesh.position.distanceTo(cam.position);
  g.renderer.render(g.scene, cam);
  return { tempos, ndc: ndc.toArray().map(n => +n.toFixed(3)), dist: +dist.toFixed(2) };
});
console.log(JSON.stringify(out));
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/s72b_tempo_side.png', timeout: 120000 });
await browser.close(); server.kill(); process.exit(0);
