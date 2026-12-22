// s46 verify: re-shoot the failed angles after the angular-relief rebuild.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4313;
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
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s46v2_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.5');
{
  await freeze();
  await snap('mtn_north_eye', [0, 1.7, -225], [0, 90, -800], 60);
  await snap('mtn_south_eye', [0, 1.7, 225], [0, 90, 800], 60);
  await snap('mtn_east_eye', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('mtn_west_eye', [-225, 1.7, 0], [-800, 90, 0], 60);
  await snap('mtn_closeup_n', [0, 40, -330], [60, 160, -780], 55);
  await snap('mtn_south_band', [0, 26, 200], [0, 60, 700], 62);
  await snap('scrub_range', [230, 12, 60], [420, 20, 140], 55);
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await snap('street_day_eye', [0, 1.7, -8], [0, 2.0, -60], 62);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
