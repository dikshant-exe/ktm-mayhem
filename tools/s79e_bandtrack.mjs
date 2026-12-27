// s79e: does the mint band hold screen position (rim cut) or track terrain
// (albedo)? Street camera at several positions/heights.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4495;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.renderer.render = real;
});
const poses = [
  { name: 'in225', ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 40, tz: -700 },
  { name: 'in280', ex: 0, ey: 1.7, ez: -280, tx: 0, ty: 40, tz: -700 },
  { name: 'in330', ex: 0, ey: 1.7, ez: -330, tx: 0, ty: 40, tz: -700 },
  { name: 'high225', ex: 0, ey: 40, ez: -225, tx: 0, ty: 10, tz: -700 },
  { name: 'west225', ex: -225, ey: 1.7, ez: 0, tx: -700, ty: 40, tz: 0 },
];
for (const p of poses) {
  await page.evaluate((p) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    g.renderer.render(g.scene, cam);
  }, p);
  await page.screenshot({ path: `shots/s79e_${p.name}.png` });
  console.log('shot', p.name);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
