// Is the mustard edge the shadow frustum? Toggle shadowMap and re-shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => { window.__game.player.placeAt({ x: -46, y: 0, z: -60 }, 0); });
await page.waitForTimeout(8000);
await page.screenshot({ path: 'shots/fb10d_with.png' });
await page.evaluate(() => {
  const g = window.__game;
  // hide the sun's shadow contribution without touching the light: set
  // shadow camera to huge so everything is "in frustum" — tests the
  // frustum-edge hypothesis directly.
  const sun = g.dayNight.sun;
  sun.shadow.camera.left = -200; sun.shadow.camera.right = 200;
  sun.shadow.camera.top = 200; sun.shadow.camera.bottom = -200;
  sun.shadow.camera.updateProjectionMatrix();
});
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/fb10d_big.png' });
console.log('done');
await browser.close(); server.kill(); process.exit(0);
