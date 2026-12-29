// s88 A/B: raw-render the s87 aerial + midband cams at pinned noon (no
// composer) so albedo levers on the front band can be measured with region
// stats (s85_rstats). Usage: node tools/tmp/s88_ab.mjs <tag>
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const tag = process.argv[2] || 'BASE';
const PORT = 4629;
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
  window.__pose = (time, rain) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = rain || 0;
    g.police.wanted = 0;
    window.__setPaused(false);
    g.dayNight.time = time;
    window.__pump(8);
    window.__setPaused(true);
    console.log('POSE', g.dayNight.time.toFixed(3) % 1, g.dayNight.label);
  };
  // cams = the s87 sweep's aerial + midband rows, rendered raw
  window.__snap = (which) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    const g = window.__game;
    const u = g.sky.field.uniforms;
    if (which === 'aerial') {
      cam.position.set(60, 190, -80); cam.lookAt(0, 60, -760);
      u.uHazeAnchor.value = 520; u.uHazeBase.value = 30;
    } else {
      cam.position.set(0, 12, -300); cam.lookAt(0, 45, -480);
      u.uHazeAnchor.value = 183; u.uHazeBase.value = u.uHazeBase.value;
    }
    g.scene.fog.near = 70; g.scene.fog.far = 1670;
    g.renderer.render(g.scene, cam);
    // read the pin back: a dead pin must not pass silently (s87 lesson)
    return g.dayNight.time.toFixed(4);
  };
});
await page.evaluate(([t, rn]) => window.__pose(t, rn), [0.5, 0]);
for (const which of ['aerial', 'midband']) {
  const pin = await page.evaluate((w) => window.__snap(w), which);
  await page.screenshot({ path: `shots/s88ab_${tag}_${which}.png` });
  console.log('shot', tag, which, 'pin', pin, errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
