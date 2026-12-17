// Frozen-frame full-city aerial: kill rAF, render a custom high camera.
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
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
  cam.position.set(0, 260, 170.01);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/s13v_aerial.png' });
console.log('shot s13v_aerial');
await browser.close(); server.kill(); process.exit(0);
