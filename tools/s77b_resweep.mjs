// s77b: corrected re-sweep — proper dawn/dusk times, __applyFog for teleports.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4498;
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
const FOG = '(() => { for (let i = 0; i < 14; i++) window.__applyFog(1); })()';
const shots = [
  { name: 's77b_dawn_sunrise', time: 0.24, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77b_dawn_low', time: 0.22, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77b_dusk', time: 0.74, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -60 },
  { name: 's77b_golden_sunward', time: 0.70, ex: -46, ey: 1.7, ez: -84, tx: -60, ty: 2.2, tz: -20 },
  { name: 's77b_aerial', time: 0.5, code: FOG, ex: 0, ey: 430, ez: 0, tx: 0, ty: 0, tz: -80 },
  { name: 's77b_oblique', time: 0.5, code: FOG, ex: 0, ey: 42, ez: -260, tx: 0, ty: 8, tz: -560 },
  { name: 's77b_mtn', time: 0.5, code: FOG, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 's77b_street_crowd', time: 0.5, code: `(() => { const g=window.__game; const ps=g.peds.peds.filter(p=>{const w=new g.THREE.Vector3(); (p.model||p.rig&&p.rig.root||p.mesh).getWorldPosition(w); return Math.abs(w.z) < 120 && Math.abs(w.x) < 120;}).slice(0,9); const ws=ps.map(p=>{const w=new g.THREE.Vector3(); (p.model||p.rig&&p.rig.root||p.mesh).getWorldPosition(w); return w;}); const c=new g.THREE.Vector3(); ws.forEach(w=>c.add(w)); c.divideScalar(ws.length); window.__pose={ex:c.x+9,ey:1.75,ez:c.z+7,tx:c.x,ty:1.2,tz:c.z}; })()` },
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
