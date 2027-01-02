// s106: ray-owner confirmation at the ring aerial pose via runtime shader
// patches (MISS reported — no silent no-ops). Arms:
//   base   — untouched
//   m_det  — the whole detGate relief dies under plainAir (aerial views)
//   m_pldet— only the plain/terrace relief arm dies under plainAir
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4518;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 400)); });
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
  const field = g.sky.field.mesh.material;
  window.__mat = field;
  window.__patch = (pairs) => {
    const m = window.__mat;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 60); fs = fs.split(from).join(to); }
    m.fragmentShader = fs; m.needsUpdate = true;
    return 'ok';
  };
  window.__unpatch = () => {
    const m = window.__mat;
    if (m.__origFS) { m.fragmentShader = m.__origFS; m.needsUpdate = true; }
  };
  window.__snap = () => {
    const g = window.__game;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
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
  };
});
console.log('field mat found:', await page.evaluate(() => !!window.__mat));
const ARMS = {
  base: null,
  m_det: [[
    'float detGate = steep * (1.0 - far2 * 0.78) * (1.0 - smoothstep(0.30, 0.65, snowK));',
    'float detGate = (steep * (1.0 - far2 * 0.78) * (1.0 - smoothstep(0.30, 0.65, snowK))) * (1.0 - plainAir);',
  ], [
    'detGate = max(detGate, max(plainK * 0.30, terraceK * 0.35) * (1.0 - far * 0.7));',
    'detGate = max(detGate, max(plainK * 0.30, terraceK * 0.35) * (1.0 - far * 0.7) * (1.0 - plainAir));',
  ]],
  m_pldet: [[
    'detGate = max(detGate, max(plainK * 0.30, terraceK * 0.35) * (1.0 - far * 0.7));',
    'detGate = max(detGate, max(plainK * 0.30, terraceK * 0.35) * (1.0 - far * 0.7) * (1.0 - plainAir));',
  ]],
};
for (const [name, pairs] of Object.entries(ARMS)) {
  await page.evaluate(() => window.__unpatch());
  if (pairs) {
    const st = await page.evaluate((p) => window.__patch(p), pairs);
    if (st !== 'ok') { console.log(name, st); continue; }
  }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s106f_${name}.png` });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, se.length ? 'SHADERERR ' + se[0].slice(0, 200) : 'ok');
  errs.length = 0;
}
await browser.close(); server.kill();
for (const name of Object.keys(ARMS)) {
  const f = `shots/s106f_${name}.png`;
  if (!fs.existsSync(f)) continue;
  const png = PNG.sync.read(fs.readFileSync(f));
  const report = (x, y, w, h) => {
    let sd = 0, n = 0, mean = [0, 0, 0];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const o = (j * png.width + i) * 4;
      mean[0] += png.data[o]; mean[1] += png.data[o + 1]; mean[2] += png.data[o + 2]; n++;
    }
    mean = mean.map(v => v / n);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const o = (j * png.width + i) * 4;
      sd += (png.data[o] - mean[0]) ** 2 + (png.data[o + 1] - mean[1]) ** 2 + (png.data[o + 2] - mean[2]) ** 2;
    }
    return `mean (${mean.map(v => v | 0).join(',')}) sd ${Math.sqrt(sd / n) | 0}`;
  };
  console.log(name.padEnd(7), 'rayfan', report(60, 60, 560, 260));
}
process.exit(0);
