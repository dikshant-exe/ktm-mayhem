// s100: in the SEEDED failing boot (seed 2), A/B post passes + scene suspects.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4615;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let a = 2 >>> 0;
  Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.72`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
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
const shot = async (name) => {
  await page.evaluate(() => window.__game.post.composer.render());
  await page.screenshot({ path: `shots/s100_bi_${name}.png` });
  console.log('shot', name);
};
await shot('full');
await page.evaluate(() => { window.__game.post.gtao.enabled = false; }); await shot('nogtao');
await page.evaluate(() => { window.__game.post.bloom.enabled = false; }); await shot('nogtao_nobloom');
// restore, kill the sky dome (shader clouds/haze live there)
await page.evaluate(() => { window.__game.post.gtao.enabled = true; window.__game.post.bloom.enabled = true;
  const g = window.__game; g.sky.field.visible = false; }); await shot('noskyfield');
await browser.close(); server.kill(); process.exit(0);
