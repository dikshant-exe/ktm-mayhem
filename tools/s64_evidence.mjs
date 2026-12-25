// s64: fresh-eyes battery over the s63 next-tier weaknesses + core re-judge.
// Targets: (1) market stall BACKS from street side, (2) temple-square
// forecourt brick repeat / empty foreground, (3) twin dominant peaks at
// noon plaza angles, (4) Kenney wheel outer face close-up, plus core scenes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4421;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999;
    g.monsoon.rain = 0;
    if (g.dayNight) g.dayNight.time = +new URLSearchParams(location.search).get('time') || g.dayNight.time;
  });
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s64_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

// ---------- noon: s63 carried-forward targets ----------
await load('?time=0.5');
{
  await freeze();
  // (1) stall backs: row along x=0 footpath (x=-6.6, z 8..38) — shot from the
  // crossing street z=46 looking south down the row (backs + sides oblique)
  await snap('stallbacks_north', [-3, 1.7, 50], [-6.6, 1.4, 20], 58);
  // and from the west, looking east across the row
  await snap('stallbacks_west', [-16, 1.7, 22], [-6.6, 1.4, 24], 58);
  // (2) temple forecourt: wide from the plaza approach, big foreground
  await snap('forecourt', [-46, 1.7, -30], [-69, 4, -69], 62);
  await snap('forecourt_low', [-52, 1.2, -44], [-69, 5, -69], 66);
  // (3) twin peaks from plaza angle
  await snap('peaks_plaza', [-69, 1.7, -69], [-260, 85, -230], 48);
  await snap('peaks_street', [0, 1.7, -8], [-300, 90, -260], 45);
  // (4) wheel close-up: parked vehicle wheel
  await snap('wheel_close', [12.2, 0.9, -20.8], [10.6, 0.45, -20.4], 40);
  // core re-judge
  await snap('noon_street', [0, 1.7, -8], [0, 2.2, -70], 62);
  await snap('noon_market', [0.8, 1.7, -10], [0.8, 1.4, -42], 58);
  await snap('noon_plaza', [-46, 1.7, -30], [-69, 6, -69], 58);
  await thaw();
}
// ---------- dusk peaks ----------
await load('?time=0.72');
{
  await freeze();
  await snap('dusk_range', [-184, 1.7, 0], [-500, 60, 0], 55);
  await thaw();
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
