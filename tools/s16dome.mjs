// s16: dome close-ups after the weathering pass — south plaza distance + west close.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const shots = [
  ['s16dome_close', [15.5, 2.2, 23], [23, 3.4, 23]],
  ['s16dome_34', [30, 1.8, 34], [23, 3.5, 23]],
  ['s16dome_north', [23, 2.0, 12.5], [23, 3.5, 23]],
];
for (const [name, pos, look] of shots) {
  await page.evaluate(([pos, look]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(look[0], look[1], look[2]);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [pos, look]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
await browser.close(); server.kill(); process.exit(0);
