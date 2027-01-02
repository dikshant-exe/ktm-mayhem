// s106 own3: geometry-vs-shader split + normal-borne check for the ring-aerial
// rays. Arms: base / override (flat grey basic material = pure geometry) /
// normtest=horiz (uniform lighting) / azmute=full (tangential wash pushed far).
// Ray region = upper-left plain fan, rect (60,60)-(620,320).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const PORT = 4515;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const ARMS = [
  ['base', '?time=0.5', null],
  ['override', '?time=0.5', 'ovr'],
  ['normhoriz', '?time=0.5&normtest=horiz', null],
  ['azmutfull', '?time=0.5&azmute=full', null],
];
const files = {};
for (const [tag, q, mode] of ARMS) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((mode) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    if (mode === 'ovr') {
      const prev = g.scene.overrideMaterial;
      window.__restoreOvr = () => { g.scene.overrideMaterial = prev; };
      g.scene.overrideMaterial = new g.THREE.MeshBasicMaterial({ color: 0x888888 });
    }
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(170, 260, 170);
    cam.lookAt(200, 0, 200);
    const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const farT = smooth(cam.position.y, 30, 300);
    const edgeK = smooth(Math.hypot(cam.position.x, cam.position.z), 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
    if (window.__restoreOvr) { window.__restoreOvr(); window.__restoreOvr = null; }
  }, mode);
  const f = `shots/s106d_${tag}.png`;
  await page.screenshot({ path: f });
  files[tag] = f;
  console.log('shot', tag, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill();
function rectStats(f, x, y, w, h) {
  const img = PNG.sync.read(readFileSync(f));
  let sd = 0, n = 0, mean = [0, 0, 0];
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * img.width + i) * 4;
    mean[0] += img.data[k]; mean[1] += img.data[k + 1]; mean[2] += img.data[k + 2]; n++;
  }
  mean = mean.map(v => v / n);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * img.width + i) * 4;
    sd += (img.data[k] - mean[0]) ** 2 + (img.data[k + 1] - mean[1]) ** 2 + (img.data[k + 2] - mean[2]) ** 2;
  }
  return `mean (${mean.map(v => v | 0).join(',')}) sd ${Math.sqrt(sd / n) | 0}`;
}
for (const tag of Object.keys(files)) console.log(tag.padEnd(10), 'rayfan', rectStats(files[tag], 60, 60, 560, 260));
process.exit(0);
