// s75 quick: rebuild + reshoot just the mountain cameras (closeup, eye, oblique).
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
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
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
const cams = [
  ['closeup', 0, 40, -330, 60, 160, -780, 55],
  ['eye', 0, 1.7, -225, 0, 90, -800, 55],
  ['oblique', 0, 42, -260, 0, 8, -560, 55],
  ['golden', -46, 1.7, -30, -46, 2.2, -90, 55],
];
const tag = process.argv[2] || 's75q';
for (const [cn, ex, ey, ez, tx, ty, tz, fov] of cams) {
  await page.evaluate((c) => {
    const g = window.__game;
    g.camera.fov = c[7]; g.camera.position.set(c[1], c[2], c[3]); g.camera.lookAt(c[4], c[5], c[6]);
    g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [cn, ex, ey, ez, tx, ty, tz, fov]);
  await page.screenshot({ path: `shots/${tag}_${cn}.png` });
  console.log('shot', tag, cn, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
