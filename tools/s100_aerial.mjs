// s100: judge the s99 carry (5) — aerial "white blocks on a tan pancake".
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4618;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const shots = [
  { name: 'aerial_noon', time: 0.5, ex: 0, ey: 520, ez: 0, tx: 0, ty: 0, tz: -90 },
  { name: 'aerial_oblique', time: 0.5, ex: 170, ey: 260, ez: 170, tx: 200, ty: 0, tz: 200 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(20);
    g.renderer.render = real;
  });
  await page.evaluate((s) => {
    const cam = window.__game.camera;
    cam.position.set(s.ex, s.ey, s.ez); cam.lookAt(s.tx, s.ty, s.tz);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    g.post.composer.render();
  }, s);
  console.log('shot', s.name);
  await page.screenshot({ path: `shots/s100_${s.name}.png` });
}
await browser.close(); server.kill(); process.exit(0);
