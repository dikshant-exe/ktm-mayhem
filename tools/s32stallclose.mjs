// s32: three candidate vantages for the stall-rear close-up, one run.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4252', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:4252/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s32c_${name}.png` });
  console.log('shot', name);
}
// rear cloth of stall (-6.6,12.2) sits at z=11.045, facing -Z
const tx = -6.6, tz = 11.045;
await snap('a_oblique', [-2.2, 1.7, 6.0], [tx, 1.4, tz]);      // from plaza edge, oblique
// night of the same vantage — deterministic steps (rAF unreliable headless)
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.97; g.dayNight.loadshedding = false;
  for (let i = 0; i < 8; i++) window.__stepOnce(1 / 30);
});
await snap('a_oblique_night', [-2.2, 1.7, 6.0], [tx, 1.4, tz]);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
