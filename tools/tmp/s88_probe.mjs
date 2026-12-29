// s88: probe the live uniforms + gate math at the pinned noon pose.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4649;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
  window.__setpose = () => {
    const g = window.__game;
    window.__setPaused(false);
    g.dayNight.time = 0.5;
    window.__pump(8);
    window.__setPaused(true);
  };
});
await page.evaluate(() => window.__setpose());
const out = await page.evaluate(() => {
  const u = window.__game.sky.field.uniforms;
  return {
    sy: u.uSunDir.value.y.toFixed(3), sun: [u.uSunDir.value.x.toFixed(2), u.uSunDir.value.z.toFixed(2)],
    dayK: u.uDayK.value.toFixed(2), hazeK: u.uHazeK.value.toFixed(4),
    hazeAnchor: u.uHazeAnchor.value, hazeBase: u.uHazeBase.value,
  };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);
