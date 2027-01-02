// s104: fresh harsh re-judgment sweep on the committed s103 state.
// Same pose family as the s99 fresheyes (uniform-matched detached camera,
// fog/haze matched per height/distance) so verdicts are comparable.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4510;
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
const R = k => (k - 5) * 46; // road line k (GRID_N=5, SPACING=46)
const shots = [
  { name: 's104_aerial', time: 0.5, ex: 0, ey: 520, ez: 0, tx: 0, ty: 0, tz: -90 },
  { name: 's104_thamel_v', time: 0.5, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.0, tz: -175 },
  { name: 's104_thamel_h', time: 0.5, ex: -130, ey: 1.7, ez: R(4) - 3.5, tx: -55, ty: 2.0, tz: R(4) - 3.5 },
  { name: 's104_thamel_shopnight', time: 0.90, ex: R(4) - 3, ey: 1.6, ez: -110, tx: R(4) - 16, ty: 1.6, tz: -140 },
  { name: 's104_centre_day', time: 0.5, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's104_stupa_day', time: 0.5, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
  { name: 's104_stupa_dusk', time: 0.78, ex: 44, ey: 3.2, ez: 42, tx: 69, ty: 12, tz: 69 },
  { name: 's104_west_day', time: 0.5, ex: -90, ey: 3.0, ez: -88, tx: -115, ty: 10, tz: -115 },
  { name: 's104_crowd', time: 0.5, ex: R(4) - 2, ey: 1.65, ez: -120, tx: R(4) + 5, ty: 1.4, tz: -140 },
  { name: 's104_drive', time: 0.5, code: `(() => { const g=window.__game; const v=g.vehicles.nearest(g.player.pos,99999); if(v&&g.player.enterVehicle) g.player.enterVehicle(v); const w=new g.THREE.Vector3(); v.mesh.getWorldPosition(w); const f=new g.THREE.Vector3(Math.sin(v.heading),0,Math.cos(v.heading)); window.__pose={ex:w.x-f.x*6,ey:2.7,ez:w.z-f.z*6,tx:w.x+f.x*9,ty:1.2,tz:w.z+f.z*9}; })()` },
  // s108: the old pose (-115,-120) spawned the camera INSIDE a block (solid
  // brown frame — s107 known-left 3, a harness bug not a game bug). Moved to
  // the R(4) street centreline, same heading south as thamel_v.
  { name: 's104_golden', time: 0.70, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -175 },
  { name: 's104_night', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
  { name: 's104_night_far', time: 0.93, ex: 0, ey: 60, ez: 60, tx: -115, ty: 8, tz: -115 },
  { name: 's104_ring_day', time: 0.5, ex: R(8) + 3.5, ey: 1.7, ez: 140, tx: R(8) + 3.5, ty: 2.0, tz: 205 },
  { name: 's104_ring_aerial', time: 0.5, ex: 170, ey: 260, ez: 170, tx: 200, ty: 0, tz: 200 },
  { name: 's104_monsoon', time: 0.55, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60, code: `(() => { const g=window.__game; g.monsoon.timer=10; g.monsoon.rain=1; })()` },
  { name: 's104_mtn', time: 0.5, ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800 },
  // boot-default look (what a player actually gets), player's own camera
  { name: 's104_boot_default', time: null },
];
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/${s.time != null ? `?time=${s.time}` : ''}`, { waitUntil: 'load' });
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
  if (s.code) await page.evaluate(s.code);
  if (s.time == null) {
    // no pose: let the game's own camera run a few live frames
    await page.evaluate(() => { window.__pump(30); });
    await page.screenshot({ path: `shots/${s.name}.png` });
    console.log('shot', s.name, (errors[0] || '').slice(0, 160)); errors.length = 0;
    continue;
  }
  await page.evaluate((s) => {
    const p = window.__pose || s;
    const g = window.__game;
    const cam = new g.camera.constructor(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const farT = smooth(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = smooth(camR, 100, 225);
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
