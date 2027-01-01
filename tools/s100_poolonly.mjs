// s100 probe 3 — correct rig. For each night pose:
//   (a) full scene WITH pools via the live composer (pose copied into the
//       live camera so postfx actually applies to the detached view)
//   (b) same, pools hidden
//   (c) POOLS ONLY, plain renderer, black backdrop — the pool layer alone
// Diff a vs b, and save c for direct judgment.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4603;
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
const R = k => (k - 5) * 46;
const shots = [
  { name: 'n_v', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
  { name: 'n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  { name: 'n_ring', time: 0.93, ex: R(8) + 3.5, ey: 1.7, ez: 140, tx: R(8) + 3.5, ty: 2.2, tz: 205 },
];
const diffPct = (a, b) => {
  let d = 0, tot = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    tot++;
    const da = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (da > 24) d++;
  }
  return (100 * d / tot).toFixed(2);
};
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  const res = await page.evaluate((s) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    // pose into the LIVE camera so composer.render sees it
    const cam = g.camera;
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    let pools = [];
    g.scene.traverse(o => { if (o.isInstancedMesh && o.material === g.city.lampPoolMat) pools.push(o); });
    const draw = () => g.post.composer.render();
    pools.forEach(p => p.visible = true); draw();
    const bufA = g.renderer.domElement.toDataURL('image/png');
    pools.forEach(p => p.visible = false); draw();
    const bufB = g.renderer.domElement.toDataURL('image/png');
    pools.forEach(p => p.visible = true);
    // pools only, plain renderer on black
    const hidden = [];
    g.scene.traverse(o => { if (o.visible && !pools.includes(o)) { hidden.push(o); o.visible = false; } });
    const oldBg = g.scene.background; g.scene.background = null;
    const oldFog = g.scene.fog; g.scene.fog = null;
    g.renderer.render(g.scene, cam);
    const bufC = g.renderer.domElement.toDataURL('image/png');
    g.scene.background = oldBg; g.scene.fog = oldFog;
    hidden.forEach(o => o.visible = true);
    draw();
    return { bufA, bufB, bufC, poolsCount: pools.length };
  }, s);
  const a = PNG.sync.read(Buffer.from(res.bufA.split(',')[1], 'base64'));
  const b = PNG.sync.read(Buffer.from(res.bufB.split(',')[1], 'base64'));
  const c = PNG.sync.read(Buffer.from(res.bufC.split(',')[1], 'base64'));
  fs.writeFileSync(`shots/s100o_${s.name}_with.png`, PNG.sync.write(a));
  fs.writeFileSync(`shots/s100o_${s.name}_without.png`, PNG.sync.write(b));
  fs.writeFileSync(`shots/s100o_${s.name}_poolsonly.png`, PNG.sync.write(c));
  let maxr = 0, nonBlack = 0;
  for (let i = 0; i < c.data.length; i += 4) { if (c.data[i] > maxr) maxr = c.data[i]; if (c.data[i] + c.data[i + 1] + c.data[i + 2] > 30) nonBlack++; }
  console.log(s.name, 'pools', res.poolsCount, 'composerDiff%', diffPct(a, b), 'poolsonly maxR', maxr, 'nonBlack px', nonBlack);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
