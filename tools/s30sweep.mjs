// s30 sweep continuation: glancing corner sweeps hunting the s25 grey slab.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4232', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
async function load(q) {
  await page.goto(`http://localhost:4232/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s30_${name}.png`, timeout: 90000 });
  console.log('shot', name);
}
await load('?time=0.5');
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const spots = [
  [[20, 2.2, -60], [46, 1.2, -46]], [[-60, 2.2, 20], [-46, 1.2, 46]],
  [[60, 2.2, 60], [46, 1.2, 46]], [[-20, 2.2, -60], [-46, 1.2, -46]],
  [[8, 2.0, -88], [0, 1.2, -92]], [[-88, 2.0, -8], [-92, 1.2, 0]],
  [[30, 2.4, 74], [46, 1.4, 92]], [[74, 2.4, -30], [92, 1.4, -46]],
];
let i = 0;
for (const [f, t] of spots) { await snap(`sweep${i++}`, f, t); }
await browser.close(); server.kill(); process.exit(0);
