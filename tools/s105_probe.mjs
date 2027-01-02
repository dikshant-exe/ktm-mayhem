// s105: which structure terms are actually ALIVE on the giants at the street
// mountain camera (the s104 sweep verdict: cap = satin, rock body = flat
// slate)? Render the s104_mtn pose per killfield variant, crop the left
// giant, and pixel-stat the cap + rock-body rects so the verdict is measured.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';
const PORT = 4511;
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
// left-giant rects measured on shots/s104_mtn.png: cap ~ (250,70)-(500,260),
// rock body strip under the snowline ~ (170,240)-(560,400)
const RECTS = { cap: [250, 90, 250, 170], rock: [170, 250, 390, 150] };
for (const kf of ['base']) {
  const q = kf === 'base' ? '?time=0.5' : `?time=0.5&killfield=${kf}`;
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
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
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -238);
    cam.lookAt(0, 90, -800);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  });
  await page.screenshot({ path: `shots/s105_${kf}.png` });
  console.log('shot', kf, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill();
for (const kf of ['base']) {
  const f = `shots/s105_${kf}.png`;
  execSync(`node tools/crop.mjs ${f} shots/s105_${kf}_crop.png 150 60 420 360 1.5`);
  for (const [name, [x, y, w, h]] of Object.entries(RECTS)) {
    const out = execSync(`node tools/s104_stats.mjs ${f} ${x} ${y} ${w} ${h}`).toString().trim();
    console.log(kf, name, out.replace(f + ' ', ''));
  }
}
process.exit(0);
