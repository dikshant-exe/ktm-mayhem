// s82 A/B: pixel stats of the giant body zones, old-build baseline frame
// (shots/s82_k_baseline.png, committed state) vs fresh render of the new build.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const stats = (file, zones) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  const out = {};
  for (const [name, [fx0, fx1, fy0, fy1]] of Object.entries(zones)) {
    const x0 = Math.floor(png.width * fx0), x1 = Math.floor(png.width * fx1);
    const y0 = Math.floor(png.height * fy0), y1 = Math.floor(png.height * fy1);
    let n = 0, sr = 0, sg = 0, sb = 0; const lum = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * png.width + x) * 4;
      lum.push(0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]);
      sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; n++;
    }
    const mean = lum.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
    out[name] = { mean: +mean.toFixed(1), sd: +sd.toFixed(2), rgb: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] };
  }
  return out;
};
// game-camera view zones: mid-body strip, apron band, foothill reference
const Z = { body: [0.16, 0.32, 0.30, 0.40], apron: [0.16, 0.32, 0.42, 0.55] };
console.log('OLD (committed):', JSON.stringify(stats('shots/s82_k_baseline.png', Z)));

const PORT = 4545;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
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
  window.__pump(60);
  g.renderer.render = real;
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 1.7, -225); g.camera.lookAt(0, 90, -800);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
await page.evaluate(() => window.__snap());
await page.screenshot({ path: 'shots/s82_new_baseline.png' });
console.log('NEW (s82 fix):  ', JSON.stringify(stats('shots/s82_new_baseline.png', Z)));
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
