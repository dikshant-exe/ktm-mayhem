// s99 snow-speckle A/B: which term renders the caps as TV static at city
// distance? Variants: baseline / snowtex (diffuse killed) / snown (texture
// normals killed) / sasn (sastrugi relief normals killed) / det (det relief
// normals killed). Same mountain pose each time + a 2x crop of the big peak.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4502;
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
for (const kf of ['base', 'snowtex', 'snown', 'sasn', 'det']) {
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
    window.__peak = (() => { // project the big central peak for the crop
      const v = new g.THREE.Vector3(0, 200, -800).project(cam);
      return { x: (v.x * 0.5 + 0.5) * 1280, y: (1 - (v.y * 0.5 + 0.5)) * 720 };
    })();
  });
  await page.screenshot({ path: `shots/s99ab_${kf}.png` });
  const p = await page.evaluate(() => window.__peak);
  await page.screenshot({ path: `shots/s99ab_${kf}_crop.png`, clip: { x: Math.max(0, p.x - 260), y: Math.max(0, p.y - 200), width: 520, height: 400 } });
  console.log('shot', kf, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
