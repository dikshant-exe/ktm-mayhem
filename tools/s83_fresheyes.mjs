// s83 fresh eyes: re-judge the two s82 carries —
//  (1) front-lit noon giant body still soft at 600-800 m,
//  (2) golden-hour giant at the street end reads grey-pale.
// Evidence first: noon street cam + body crop, golden-hour street views at
// THREE headings (toward sun, across sun, away) + a raised golden body crop.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4561;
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
  { name: 's83_noon_street', time: 0.5, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 's83_noon_body', time: 0.5, ex: 0, ey: 25, ez: -520, tx: 0, ty: 70, tz: -830 },
  { name: 's83_noon_crop', time: 0.5, ex: 30, ey: 55, ez: -430, tx: 0, ty: 130, tz: -800 },
  // golden hour: sun is in the west at time 0.70. Street-end views at three headings.
  { name: 's83_gold_north', time: 0.70, ex: 0, ey: 1.7, ez: -30, tx: 0, ty: 90, tz: -800 },
  { name: 's83_gold_west', time: 0.70, ex: 0, ey: 1.7, ez: -225, tx: -600, ty: 90, tz: -225 },
  { name: 's83_gold_east', time: 0.70, ex: 0, ey: 1.7, ez: -225, tx: 600, ty: 90, tz: -225 },
  // the s82_golden framing (the shot that showed the grey-pale giant)
  { name: 's83_gold_s82frame', time: 0.70, ex: -46, ey: 1.7, ez: -30, tx: -46, ty: 2.2, tz: -90 },
  // raised golden body crop (north street end, same as noon_body but golden)
  { name: 's83_gold_body', time: 0.70, ex: 0, ey: 25, ez: -520, tx: 0, ty: 70, tz: -830 },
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
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
