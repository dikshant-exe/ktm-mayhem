// s62c: noon mountain evidence — clear views + peak zoom, sun-side & shade-side.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4429;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.dayNight.time = 0.5;
  window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
});
const info = await page.evaluate(() => {
  const g = window.__game;
  // sun azimuth from the live offset (s60 harness note)
  const so = g.dayNight.sunOffset || {};
  return { sun: [so.x, so.y, so.z].map(n => +n.toFixed(2)) };
});
console.log('sunOffset', JSON.stringify(info));
async function snap(name, px, py, pz, tx, ty, tz, fov = 55) {
  await page.evaluate(([px, py, pz, tx, ty, tz, fov]) => {
    const g = window.__game;
    g.camera.position.set(px, py, pz);
    g.camera.lookAt(tx, ty, tz);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [px, py, pz, tx, ty, tz, fov]);
  await page.screenshot({ path: `shots/s62mt_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}
// open views from the edge roads, both sun and anti-sun headings
await snap('peakL_zoom', 0, 15, 0, 250, 105, -545, 13);
await snap('peakR_zoom', 0, 15, 0, -300, 100, -530, 13);
await snap('range_wide', 0, 15, 0, 0, 70, -700, 46);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
