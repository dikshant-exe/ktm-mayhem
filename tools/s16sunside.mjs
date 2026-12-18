// s16: sun-side headings at 0.72 to judge the directional sunset burn.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4173/?time=0.72', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
for (const h of [5, 6, 7]) {
  const az = (h / 8) * Math.PI * 2;
  await page.evaluate(([az]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [az]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s16sun_${h}.png` });
  console.log('shot', h);
}
await browser.close(); server.kill(); process.exit(0);
