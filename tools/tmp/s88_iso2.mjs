// s88 ISO: which composer pass turns the structured raw front (124.9/20.7)
// into the composited cream satin (203.5/7.6)? Render the s87 aerial cam
// through the composer with each pass toggled, via the game camera (paused,
// step() never touches it after freeze — s87 lesson).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4639;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
await page.addInitScript(() => {
  let tt = 0;
  performance.now = () => { tt += 16.7; return tt; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(tt); } };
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
  window.__pose = (time) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    g.police.wanted = 0;
    window.__setPaused(false);
    g.dayNight.time = time;
    window.__pump(8);
    window.__setPaused(true);
    console.log('POSE', g.dayNight.label);
  };
  window.__variant = (name) => {
    const g = window.__game;
    g.post.bloom.enabled = true; g.post.grade.enabled = true; g.post.gtao.enabled = true;
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 520; u.uHazeBase.value = 30;
    g.scene.fog.near = 70; g.scene.fog.far = 1670;
    if (name === 'rawgamecam') {
      g.camera.position.set(60, 190, -80);
      g.camera.lookAt(0, 60, -760);
      g.renderer.render(g.scene, g.camera);
    } else {
      const cam = new (window.__game.camera.constructor)(62, 16/9, 0.1, 1500);
      cam.position.set(60, 190, -80); cam.lookAt(0, 60, -760);
      const rp = g.post.composer.passes[0];
      rp.camera = cam;
      g.post.composer.render();
      rp.camera = g.camera;
    }
  }
});
await page.evaluate(() => window.__pose(0.5));
for (const name of ['rawgamecam', 'composernewcam']) {
  await page.evaluate((n) => window.__variant(n), name);
  await page.screenshot({ path: `shots/s88iso_${name}.png` });
  console.log('shot', name, errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
