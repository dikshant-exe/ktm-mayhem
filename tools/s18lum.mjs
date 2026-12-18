// s18 luminance survey: canyon-floor brightness + shadow contrast across the
// day cycle. Samples a road-region mean RGB from fixed poses per time.
// Run before and after the sun/hemi rebalance; compare tables.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const server = spawn('npx', ['vite', 'preview', '--port', '4185', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const tag = process.argv[2] || 'pre';

// region sample helper: mean RGB over a rect of the LAST screenshot
const mean = (file, x, y, w, h) => {
  const png = PNG.sync.read(readFileSync(file));
  let r = 0, g = 0, b = 0, n = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * 1280 + i) * 4; r += png.data[k]; g += png.data[k + 1]; b += png.data[k + 2]; n++;
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
};

// times: deep morning canyon risk (s12), midday, golden evening
const TIMES = ['0.28', '0.32', '0.40', '0.50', '0.60', '0.68', '0.72'];
for (const t of TIMES) {
  await page.goto(`http://localhost:4185/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
  // canyon pose: down a road, sun side lit, far side shaded; road floor band
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(46, 2.2, -40);
    cam.lookAt(46, 3, 40);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    window.__lum = { sun: g.dayNight.sun.intensity.toFixed(2), hemi: g.dayNight.hemi.intensity.toFixed(2) };
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s18lum_${tag}_${t}.png` });
  const road = mean(`shots/s18lum_${tag}_${t}.png`, 500, 560, 280, 120); // near road floor
  const lt = await page.evaluate(() => window.__lum);
  console.log(`t=${t} sun=${lt.sun} hemi=${lt.hemi} roadRGB=${road}`);
}
await browser.close(); server.kill(); process.exit(0);
