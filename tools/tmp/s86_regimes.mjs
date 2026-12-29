// s85 regime check at the mountain-facing street cam: noon / golden / dusk /
// night / rain / aerial, pinned + paused per the s84 harness lessons.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4619;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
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
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__pose = (time, rain) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = rain || 0;
    g.police.wanted = 0;
    window.__setPaused(false); // s84c trap #2: updates only run unpaused
    g.dayNight.time = time;
    window.__pump(8);
    window.__setPaused(true);
    console.log('POSE', time.toFixed(3), g.dayNight.label);
  };
  window.__snapStreet = () => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -225);
    cam.lookAt(0, 90, -800);
    const g = window.__game;
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    g.scene.fog.near = 70; g.scene.fog.far = 470;
    g.renderer.render(g.scene, cam);
  };
  window.__snapAerial = () => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 260, -140);
    cam.lookAt(0, 40, -700);
    const g = window.__game;
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 0; u.uHazeBase.value = 0;
    g.scene.fog.near = 70; g.scene.fog.far = 1670;
    g.renderer.render(g.scene, cam);
  };
});
const POSES = [
  ['noon', 0.5, 0, 'street'],
  ['gold', 0.70, 0, 'street'],
  ['dusk', 0.745, 0, 'street'],
  ['night', 0.88, 0, 'street'],
  ['rain', 0.5, 1, 'street'],
  ['aerial', 0.5, 0, 'aerial'],
];
for (const [name, time, rain, camPose] of POSES) {
  await page.evaluate(([t, rn]) => window.__pose(t, rn), [time, rain]);
  await page.evaluate((p) => (p === 'aerial' ? window.__snapAerial() : window.__snapStreet()), camPose);
  await page.screenshot({ path: `shots/s86reg_${name}.png` });
  console.log('shot', name, errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
