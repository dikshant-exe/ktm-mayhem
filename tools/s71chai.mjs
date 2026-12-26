// s71: verify the chai pasal bleach fix (colorSpace) + door/signback rebuild
// at the s70g carry pose (camera 2.5,1.6,plazaZ+16 looking at plaza).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4491;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);

const freeze = async (name, px, py, pz, tx, ty, tz) => {
  await page.evaluate(({ px, py, pz, tx, ty, tz }) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    window.__unstub = () => { g.renderer.render = real; };
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, { px, py, pz, tx, ty, tz });
  await page.waitForTimeout(150); // present WITHOUT pumping (s70 trap)
  await page.screenshot({ path: `shots/${name}.png`, timeout: 120000 });
  console.log('shot', name, errors[0] || '');
};

const P = await page.evaluate(() => ({ x: window.__game.city.plazaCenter.x, z: window.__game.city.plazaCenter.z }));
// 1. the s70g carry pose (pasal back/side from SW of the square)
await freeze('s71_pasal_carry', 2.5, 1.6, P.z + 16, P.x + 6, 5, P.z);
// 2. straight-on back/side view ~7m out
await freeze('s71_pasal_back', 9 - 5.5, 1.6, 37 + 5.5, 9, 1.4, 37);
// 3. front (open side) from the plaza
await freeze('s71_pasal_front', 9 + 4.5, 1.6, 37 - 4.5, 9, 1.3, 37);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
