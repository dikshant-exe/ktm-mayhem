// s84 dusk-road probe v2: the world CLOCK DRIFTS ~30 game-min between page
// load and capture (probe v1 measured time 0.762, sunH -0.073 — sun BELOW
// the horizon — on a page booted at 0.742). Re-run with dayNight PINNED per
// shot: __setPaused(true), time + update(0) before each frozen render.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4585;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  window.__setPaused(true);
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  window.__roads = g.city.roadMats;
  window.__roadRough = window.__roads.map(m => m.roughness);
  window.__snap = (t) => {
    const g = window.__game;
    g.dayNight.time = t;
    g.dayNight.update(0);
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(44, 1.7, -60);
    cam.lookAt(44, 2.2, -120);
    g.scene.fog.near = 70; g.scene.fog.far = 470;
    g.renderer.render(g.scene, cam);
  };
});
const dump = (tag) => page.evaluate((tag) => {
  const g = window.__game;
  const d = g.dayNight;
  console.log(`PROBE ${tag}: time=${d.time.toFixed(3)} sunH=${d.sunHeight.toFixed(3)} effNight=${d.effNight.toFixed(3)} sunI=${d.sun.intensity.toFixed(2)} hemiI=${d.hemi.intensity.toFixed(2)} hemiC=#${d.hemi.color.getHexString()}`);
}, tag);
// 1: true golden hour, as-is
await page.evaluate(() => window.__snap(0.742)); await dump('0742_asis');
await page.screenshot({ path: 'shots/s84q_gold_asis.png' });
// 2: true golden hour, matte road
await page.evaluate(() => { for (const m of window.__roads) m.roughness = 1.0; });
await page.evaluate(() => window.__snap(0.742)); await dump('0742_rough1');
await page.screenshot({ path: 'shots/s84q_gold_rough1.png' });
await page.evaluate(() => { window.__roads.forEach((m, i) => m.roughness = window.__roadRough[i]); });
// 3: twilight (the drifted state the s83 carry actually captured)
await page.evaluate(() => window.__snap(0.765)); await dump('0765_twilight');
await page.screenshot({ path: 'shots/s84q_twilight_asis.png' });
// 4: golden hour, hemi doubled (ambient-floor test)
await page.evaluate(() => { window.__snap(0.742); window.__game.dayNight.hemi.intensity *= 2.0; window.__game.dayNight.update(0); window.__snap2 && 0; });
await page.evaluate(() => { const g = window.__game; g.dayNight.time = 0.742; g.dayNight.update(0); g.dayNight.hemi.intensity *= 2.0; });
await page.evaluate(() => window.__snap(0.742));
await page.evaluate(() => { const g = window.__game; g.dayNight.hemi.intensity *= 0.5; }); // restore approx
await page.screenshot({ path: 'shots/s84q_gold_hemi2x.png' });
console.log('errors:', errors.length ? errors.join(' | ') : 'none');
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
