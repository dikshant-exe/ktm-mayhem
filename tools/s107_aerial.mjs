// s107: single-pose verification for the aerial (outskirt floaters) +
// street mountain poses, matching the s104_sweep snap conditions.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4521;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 300)));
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
const POSES = {
  aerial: { ex: 170, ey: 260, ez: 170, tx: 200, ty: 0, tz: 200, smooth: true },
  mtn: { ex: 0, ey: 1.7, ez: -238, tx: 0, ty: 90, tz: -800, smooth: false },
};
for (const [name, p] of Object.entries(POSES)) {
  await page.evaluate(([p]) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    if (p.smooth) {
      const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const farT = smooth(cam.position.y, 30, 300);
      const edgeK = smooth(Math.hypot(cam.position.x, cam.position.z), 100, 225);
      const u = g.sky.field.uniforms;
      u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
      u.uHazeBase.value = 235 * (1 - farT);
      g.scene.fog.near = 70;
      g.scene.fog.far = 470 + 1200 * farT;
    } else {
      const u = g.sky.field.uniforms;
      u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
      g.scene.fog.near = 70; g.scene.fog.far = 470;
    }
    g.renderer.render(g.scene, cam);
  }, [p]);
  await page.screenshot({ path: `shots/s107_${name}.png` });
  console.log('shot', name, errs[0] || '');
  errs.length = 0;
}
console.log('DONE');
await browser.close(); server.kill();
process.exit(0);
