// s91: the pale road pool near the player — find the owning light.
// A/B: list all lights, then zero each one and screenshot the road area.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4643;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
await page.evaluate(() => window.__pumpHidden(30));
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__pump(2);
});
const info = await page.evaluate(() => {
  const g = window.__game;
  g.scene.traverse(o => { if (o.isLight) o.userData.s91i = +o.intensity; });
  const lights = [];
  g.scene.traverse(o => {
    if (o.isLight) lights.push({ idx: lights.length, type: o.type, intensity: +o.intensity.toFixed(2),
      pos: { x: +o.position.x.toFixed(1), y: +o.position.y.toFixed(1), z: +o.position.z.toFixed(1) },
      target: o.target ? { x: +o.target.position.x.toFixed(1), y: +o.target.position.y.toFixed(1), z: +o.target.position.z.toFixed(1) } : null,
      angle: o.angle !== undefined ? +o.angle.toFixed(2) : null, dist: o.distance });
  });
  return lights;
});
console.log('LIGHTS:', JSON.stringify(info));
// zero every light one at a time (keep sun+hemi) and shoot
for (let i = 0; i < info.length; i++) {
  const L = info[i];
  if (L.intensity === 0) continue;
  await page.evaluate((idx) => {
    const g = window.__game;
    const ls = [];
    g.scene.traverse(o => { if (o.isLight) ls.push(o); });
    ls.forEach((o, j) => { o.intensity = (j === idx) ? 0 : o.userData.s91i; });
    window.__pump(2);
  }, i);
  try { await page.screenshot({ path: `shots/s91L_off${i}_${L.type}.png`, timeout: 45000 }); } catch (e) { errors.push(String(e.message).slice(0, 60)); }
  console.log('shot off', i, L.type, L.intensity);
}
console.log('ERRORS:', errors.length ? errors.join(';') : 'none');
await browser.close(); server.kill(); process.exit(0);
