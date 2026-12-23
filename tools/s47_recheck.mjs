// s47b: verification shots for the four fixes (rim, seam, night lamps, golden).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4314;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  // loadshedding gates the lamp pools (7-13s cut windows) — pin power ON so
  // a night verdict never depends on which 30s slice the shot landed in
  await page.evaluate(() => {
    const g = window.__game;
    if (g.dayNight) { g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999; g.dayNight.update(0.016); }
  });
}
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
  await page.screenshot({ path: `shots/s47b_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });

// seam + plain (day, north heading — the seam was due north)
await load('?time=0.5');
await freeze();
await snap('seam_north', [0, 1.7, -225], [0, 90, -800], 60);
await snap('rim_aerial_high', [0, 430, 0], [0, 0, -80], 55);
await snap('rim_aerial_se', [300, 260, 300], [40, 0, 40], 55);
await thaw();

// night lamps on the previously-void mid-block stretch
await load('?time=0.93');
await freeze();
await snap('night_midblock', [44, 1.7, -60], [44, 2.0, -110], 62);
await snap('night_midblock2', [46, 1.7, -70], [46, 2.0, -20], 62);
await thaw();

// golden hour
await load('?time=0.72');
await freeze();
await snap('golden_sunward', [44, 1.7, -30], [44, 2.2, -90], 66);
await snap('golden_antisun', [44, 1.7, -30], [44, 2.2, 30], 66);
await snap('golden_mtn_west', [-225, 1.7, 0], [-800, 90, 0], 60);
await thaw();

// morning regression (sunHeight ~0.3 — the hemi trim band)
await load('?time=0.35');
await freeze();
await snap('morning_check', [44, 1.7, -60], [44, 2.0, -110], 62);
await thaw();

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
