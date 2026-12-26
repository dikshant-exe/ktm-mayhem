// s70c: fresh general postcard sweep (no open carries — hunt the next weak
// spot). Frozen-frame pattern per s70b: pump batches with the render stubbed,
// time writes THEN pumps (s69g), frozen cam render is the LAST presented
// frame (never pump after __froze — s70 lesson).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4481;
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
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  window.__realRender = real;
  window.__stub = () => { g.renderer.render = () => {}; };
  window.__unstub = () => { g.renderer.render = real; };
  window.__stub();
  window.__froze = (px, py, pz, tx, ty, tz, fov) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov || 55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
  };
});
const shot = async (name) => {
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 120000 });
  console.log('shot', name, errors[0] || '');
};
const setTime = async (t) => {
  await page.evaluate((t) => {
    const g = window.__game;
    g.dayNight.time = t;
    window.__pump(14); // DayNight applies sun/sky/fog inside update
  }, t);
};

// 1. Dawn over the plaza + stupa
await setTime(0.2);
await page.evaluate(() => {
  const P = window.__game.city.plazaCenter;
  window.__froze(P.x + 30, 16, P.z + 30, P.x, 7, P.z, 55);
});
await shot('s70c_dawn_plaza');

// 2. Noon plaza, driver eye from the street edge
await setTime(0.5);
await page.evaluate(() => {
  const P = window.__game.city.plazaCenter;
  window.__froze(P.x - 34, 1.6, P.z + 10, P.x + 4, 5, P.z, 55);
});
await shot('s70c_noon_plaza_eye');

// 3. Dusk street canyon down the central road
await setTime(0.85);
await page.evaluate(() => {
  const P = window.__game.city.plazaCenter;
  window.__froze(P.x + 2, 1.5, P.z - 70, P.x, 2.5, P.z - 5, 60);
});
await shot('s70c_dusk_canyon');

// 4. Monsoon midday street
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5;
  g.monsoon.rain = 1;
  window.__pump(20);
  const P = g.city.plazaCenter;
  window.__froze(P.x - 30, 6, P.z - 40, P.x + 6, 2, P.z, 55);
});
await shot('s70c_monsoon_street');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
