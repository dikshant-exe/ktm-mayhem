// s100: A/B the post passes at the dusk-street pose to own the rectangles.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4613;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.72`, { waitUntil: 'load' });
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
  const cam = g.camera;
  cam.position.set(0, 1.7, -8); cam.lookAt(0, 2.0, -80);
  const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
  g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
});
const variants = [
  ['full', () => {}],
  ['nogtao', (g) => { g.post.gtao.enabled = false; }],
  ['nobloom', (g) => { g.post.gtao.enabled = false; g.post.bloom.enabled = false; }],
];
for (const [name, fn] of variants) {
  await page.evaluate((fnS) => {
    const g = window.__game;
    // reset both, then apply variant
    g.post.gtao.enabled = true; g.post.bloom.enabled = true;
    const fns = { n: () => {} };
    eval('(' + fnS + ')(g)');
  }, fn.toString());
  await page.evaluate(() => window.__game.post.composer.render());
  await page.screenshot({ path: `shots/s100_ab_${name}.png` });
  console.log('shot', name);
}
// mean pixel diff between full and nogtao inside/outside the rectangles
const diff = await page.evaluate(async () => {
  return 'done';
});
await browser.close(); server.kill(); process.exit(0);
