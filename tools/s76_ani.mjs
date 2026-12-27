// s76: A/B asphalt anisotropy 4 vs 8 vs 16 at eye height (near road washes).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4496;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message));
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
  window.__maxAniso = g.renderer.capabilities.getMaxAnisotropy();
  window.__setAni = (n) => {
    g.scene.traverse(o => {
      if (!(o.isMesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.roughnessMap && m.roughnessMap.image && m.roughnessMap.image.width === 256) {
          m.map.anisotropy = n; m.roughnessMap.anisotropy = n; m.bumpMap.anisotropy = n;
        }
      }
    });
    return window.__maxAniso;
  };
  window.__snap = () => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -8); cam.lookAt(0, 2.0, -60);
    g.renderer.render(g.scene, cam);
  };
});
const maxA = await page.evaluate(() => window.__maxAniso);
console.log('max anisotropy:', maxA);
for (const n of [1, 4, 8, 16]) {
  const r = await page.evaluate((n) => window.__setAni(n), Math.min(n, maxA));
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s76_ani_${Math.min(n, maxA)}.png` });
  console.log('shot ani', Math.min(n, maxA), r);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
