// s77 fresh eyes: full sweep of gameplay views, judge for the weakest read.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4497;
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
const shots = [
  { name: 's77_street_day', time: 0.5, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77_golden', time: 0.70, ex: -46, ey: 1.7, ez: -30, tx: -46, ty: 2.2, tz: -90 },
  { name: 's77_night', time: 0.93, ex: -46, ey: 1.7, ez: -40, tx: -46, ty: 2.2, tz: -84 },
  { name: 's77_market', time: 0.5, code: `(() => { const g=window.__game; const grp=g.market.groups[0]; const w=new g.THREE.Vector3(); grp.getWorldPosition(w); window.__pose={ex:w.x+9,ey:2.1,ez:w.z+9,tx:w.x,ty:1.1,tz:w.z}; })()` },
  { name: 's77_plaza', time: 0.5, ex: -69, ey: 1.7, ez: -50, tx: -69, ty: 5, tz: -69 },
  { name: 's77_drive', time: 0.5, code: `(() => { const g=window.__game; const v=g.vehicles.nearest(g.player.pos,99999); if(v&&g.player.enterVehicle) g.player.enterVehicle(v); const w=new g.THREE.Vector3(); v.mesh.getWorldPosition(w); const f=new g.THREE.Vector3(Math.sin(v.heading),0,Math.cos(v.heading)); window.__pose={ex:w.x-f.x*6,ey:2.7,ez:w.z-f.z*6,tx:w.x+f.x*9,ty:1.2,tz:w.z+f.z*9}; })()` },
  { name: 's77_dawn', time: 0.05, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77_dusk', time: 0.80, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77_mtn', time: 0.5, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 's77_crowd', time: 0.5, code: `(() => { const g=window.__game; const ps=g.peds.peds.slice(0,9).map(p=>{const w=new g.THREE.Vector3(); (p.model||p.rig&&p.rig.root||p.mesh).getWorldPosition(w); return w;}); const c=new g.THREE.Vector3(); ps.forEach(w=>c.add(w)); c.divideScalar(ps.length); window.__pose={ex:c.x+10,ey:1.75,ez:c.z+8,tx:c.x,ty:1.2,tz:c.z}; })()` },
  { name: 's77_aerial', time: 0.5, ex: 0, ey: 430, ez: 0, tx: 0, ty: 0, tz: -80 },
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
  if (s.code) await page.evaluate(s.code);
  await page.evaluate((s) => {
    const p = window.__pose || s;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    window.__game.renderer.render(window.__game.scene, cam);
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot', s.name, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
