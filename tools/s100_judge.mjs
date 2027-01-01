// s100 judge — post-fix night street round. Legibility poses + the s92
// grazing-smudge regression class + dusk/day regression.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4606;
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
const R = k => (k - 5) * 46;
const shots = [
  { name: 'j_n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  { name: 'j_n_v', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
  { name: 'j_n_ring', time: 0.93, ex: R(8) + 3.5, ey: 1.7, ez: 140, tx: R(8) + 3.5, ty: 2.2, tz: 205 },
  // grazing regression (s92 class): camera on the kerb beside a mid-block
  // lamp pool, pool bottom-right at grazing angle, no pole in frame
  { name: 'j_graze_night', time: 0.93, ex: -42, ey: 1.7, ez: -112, tx: -75, ty: 1.6, tz: -108 },
  { name: 'j_graze_dusk', time: 0.72, ex: -42, ey: 1.7, ez: -112, tx: -75, ty: 1.6, tz: -108 },
  // dusk street — pools dial low at nightFactor<1, must not wash the street
  { name: 'j_dusk_street', time: 0.72, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  // driving POV at night — headlight pool + street pools together
  { name: 'j_n_drive', time: 0.93, code: `(() => { const g=window.__game; const v=g.vehicles.nearest(g.player.pos,99999); if(v&&g.player.enterVehicle) g.player.enterVehicle(v); const w=new g.THREE.Vector3(); v.mesh.getWorldPosition(w); const f=new g.THREE.Vector3(Math.sin(v.heading),0,Math.cos(v.heading)); window.__pose={ex:w.x-f.x*6,ey:2.7,ez:w.z-f.z*6,tx:w.x+f.x*9,ty:1.2,tz:w.z+f.z*9}; })()` },
  // day — pools must be fully invisible (opacity dial 0)
  { name: 'j_day_street', time: 0.5, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  if (s.code) await page.evaluate(s.code);
  await page.evaluate((s) => {
    const cam = window.__game.camera;
    const p = window.__pose || s;
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    g.post.composer.render();
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, 'night', await page.evaluate(() => window.__game.dayNight.nightFactor.toFixed(2)), 'poolOp', await page.evaluate(() => window.__game.city.lampPoolMat.opacity.toFixed(3)), (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
