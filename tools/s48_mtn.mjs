// s48: targeted A/B re-judge of the mountain fixes (flute meander, per-spur
// amp, shader stripe dropout + contrast compression, anti-sun haze, aerial
// fog far). Same poses as the s46 sweep mountain set.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4317;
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
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s48v_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.5');
{
  await freeze();
  await snap('east_eye', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('north_eye', [0, 1.7, -225], [0, 90, -800], 60);
  await snap('south_band', [0, 26, 200], [0, 60, 700], 62);
  await snap('closeup_n', [0, 40, -330], [60, 160, -780], 55);
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await thaw();
}
await load('?time=0.72');
{
  await freeze();
  await snap('golden_mtn_west', [-225, 1.7, 0], [-800, 90, 0], 60);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
