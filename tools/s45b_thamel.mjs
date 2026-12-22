import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4315', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
async function load(q) {
  await page.goto(`http://localhost:4315/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to, fov = 66) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s45b_${name}.png` });
  console.log('shot', name);
}
await load('?time=0.5');
await freeze();
await snap('thamel_day', [-46, 1.7, -30], [-46, 2.2, -90]);
await page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
await load('?time=0.78');
await freeze();
await snap('golden_street', [-46, 1.7, -30], [-46, 2.2, -90]);
await page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
await load('?time=0.93');
await freeze();
await snap('thamel_night', [-46, 1.7, -30], [-46, 2.2, -90]);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(0);
