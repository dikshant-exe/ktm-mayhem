// s86: empirical block map — top-down render of the city centre with grid
// markers, so sweep poses can be anchored to REAL open road.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4623;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  let t = 0; const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__snapTop = (cx, cz, h) => {
    const cam = new (window.__game.camera.constructor)(60, 16 / 9, 1, 4000);
    cam.position.set(cx, h, cz + 0.01);
    cam.lookAt(cx, 0, cz);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 0; u.uHazeBase.value = 0;
    g.scene.fog.near = 900; g.scene.fog.far = 2400;
    g.renderer.render(g.scene, cam);
  };
});
// two tiles: centre 4x4 blocks, and the north edge toward the mountains
await page.evaluate(() => window.__snapTop(44, -38, 70));
await page.screenshot({ path: 'shots/s86map_zoom44.png', timeout: 45000 });
await page.evaluate(() => window.__snapTop(23, 23, 330));
await page.screenshot({ path: 'shots/s86map_center2.png', timeout: 45000 });
console.log('done');
await browser.close(); server.kill(); process.exit(0);
