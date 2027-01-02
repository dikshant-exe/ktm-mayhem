// s105: A/B the snow mix factor — colB as-is vs snowK forced to 1.0 in the
// col mix. Pixel-diff over the cap rect localizes the steps' carrier.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4520;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) window.__mats.push(m); });
  window.__snap = () => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -238);
    cam.lookAt(0, 90, -800);
    const u = window.__game.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    window.__game.scene.fog.near = 70; window.__game.scene.fog.far = 470;
    window.__game.renderer.render(window.__game.scene, cam);
  };
  window.__patch = (pairs) => {
    for (const m of window.__mats) {
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 50); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true;
    }
    return 'ok';
  };
});
const MIX = 'col = mix(col, snowCol, snowK);';
for (const [name, pairs] of Object.entries({
  m_as_is: [],
  m_k1: [[MIX, 'col = mix(col, snowCol, 1.0);']],
  m_colonly: [[MIX, '/*mix killed*/ col = col;']],
})) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s105x_${name}.png` });
  console.log(name, 'ok');
}
await browser.close(); server.kill();
const a = PNG.sync.read(fs.readFileSync('shots/s105x_m_as_is.png'));
const b = PNG.sync.read(fs.readFileSync('shots/s105x_m_k1.png'));
const c = PNG.sync.read(fs.readFileSync('shots/s105x_m_colonly.png'));
const diff = (p, q) => {
  let n = 0, big = 0;
  for (let j = 90; j < 260; j++) for (let i = 250; i < 500; i++) {
    const o = (j * 1280 + i) * 4;
    const d = Math.abs(p.data[o] - q.data[o]) + Math.abs(p.data[o+1] - q.data[o+1]) + Math.abs(p.data[o+2] - q.data[o+2]);
    n++; if (d > 30) big++;
  }
  return `${(100 * big / n).toFixed(1)}% pixels differ >30`;
};
console.log('as_is vs k1 (cap rect):', diff(a, b));
console.log('as_is vs colonly (cap rect):', diff(a, c));
process.exit(0);
