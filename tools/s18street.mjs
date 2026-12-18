// s18 street-level evidence sweep: plaza, narrow street, driving view,
// at day / dusk / night. Fresh-eyes pass for the next defect list.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4177', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

// poses: [tag, camPos, lookAt] — roads sit on x/z multiples of 46 (half-width 5),
// plaza block spans roads 0..46 both axes, stupa at block center (23,23).
const POSES = [
  ['plaza_ne', [48, 1.8, 48], [23, 7, 23]],               // from NE corner across the plaza
  ['plaza_south', [14, 1.8, 0], [23, 8, 23]],             // angled from the south road
  ['street_canyon', [0, 1.8, -50], [0, 1.6, 60]],         // straight down a road canyon
  ['shopfront_row', [46, 1.8, 8], [46, 2.0, 40]],         // along a road, shopfronts abutting
  ['rooftop_north', [30, 1.8, 92], [23, 10, 23]],         // over rooftops toward the stupa
];
const TIMES = [['day', ''], ['dusk', '?time=0.72'], ['night', '?time=0.05']];

for (const [tag, q] of TIMES) {
  await page.goto(`http://localhost:4177/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
  for (const [pose, from, to] of POSES) {
    await page.evaluate(([from, to]) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
      cam.position.set(...from);
      cam.lookAt(...to);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
    }, [from, to]);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `shots/s18_${tag}_${pose}.png` });
    console.log('shot', `s18_${tag}_${pose}`);
  }
  // one real driving frame (live sim, chase cam)
  await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3500);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/s18_${tag}_drive.png` });
  console.log('shot', `s18_${tag}_drive`);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
