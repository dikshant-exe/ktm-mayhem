// s83 A/B after the sky.js golden-hour regime match. Same poses as
// s83_fresheyes; prints giant/sky RGB stats to compare against the
// old-build numbers logged in the s83_probe run.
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
    let n = 0, sr = 0, sg = 0, sb = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * png.width + x) * 4;
      sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; n++;
    }
    out[name] = [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
  }
  return out;
};
const PORT = 4563;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 160)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const shots = [
  { name: 's83b_gold_north', time: 0.70, ex: 0, ey: 1.7, ez: -30, tx: 0, ty: 90, tz: -800 },
  { name: 's83b_gold_west', time: 0.70, ex: 0, ey: 1.7, ez: -225, tx: -600, ty: 90, tz: -225 },
  { name: 's83b_gold_east', time: 0.70, ex: 0, ey: 1.7, ez: -225, tx: 600, ty: 90, tz: -225 },
  { name: 's83b_gold_s82frame', time: 0.70, ex: -46, ey: 1.7, ez: -30, tx: -46, ty: 2.2, tz: -90 },
  { name: 's83b_gold_body', time: 0.75, ex: 30, ey: 55, ez: -430, tx: 0, ty: 130, tz: -800 },
  // noon + dusk regressions
  { name: 's83b_noon_street', time: 0.5, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 's83b_noon_crop', time: 0.5, ex: 30, ey: 55, ez: -430, tx: 0, ty: 130, tz: -800 },
  { name: 's83b_dusk', time: 0.78, ex: 0, ey: 1.7, ez: -225, tx: -600, ty: 90, tz: -225 },
  { name: 's83b_night', time: 0.93, ex: -46, ey: 1.7, ez: -40, tx: -46, ty: 2.2, tz: -84 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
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
  });
  await page.evaluate((s) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, (errors[0] || '').slice(0, 160)); errors.length = 0;
}
console.log('gold_north giant :', JSON.stringify(stats('shots/s83b_gold_north.png', { g: [0.16, 0.45, 0.15, 0.42] })));
console.log('gold_west giant  :', JSON.stringify(stats('shots/s83b_gold_west.png', { g: [0.55, 0.85, 0.15, 0.45] })));
console.log('gold_east giant  :', JSON.stringify(stats('shots/s83b_gold_east.png', { g: [0.05, 0.40, 0.15, 0.45] })));
console.log('s82frame giant   :', JSON.stringify(stats('shots/s83b_gold_s82frame.png', { g: [0.42, 0.60, 0.12, 0.42] })));
console.log('noon giant       :', JSON.stringify(stats('shots/s83b_noon_street.png', { g: [0.16, 0.32, 0.30, 0.40] })));
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
