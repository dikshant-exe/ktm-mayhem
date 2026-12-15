// Frozen head-on of east row (x=38.5 facade) and west row of block (4,5).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const shot = async (name, px, py, pz, tx, ty, tz) => {
  await page.evaluate(([a, b, c, d, e, f]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(60, 16 / 9, 0.5, 3000);
    cam.position.set(a, b, c);
    cam.lookAt(d, e, f);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [px, py, pz, tx, ty, tz]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
};
await shot('east_row', 48, 3, 69, 37.5, 2, 69);
await shot('west_row', -2, 3, 69, 8.5, 2, 69);
await browser.close(); server.kill(); process.exit(0);
