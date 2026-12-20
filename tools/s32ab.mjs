// re-shoot the original s32_tree_day vantage for A/B
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4254', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:4254/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.evaluate(([from, to]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(...from);
  cam.lookAt(...to);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
}, [[19.2, 2.2, 23.2], [8.2, 2.5, 8.2]]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s32v_tree_ab.png' });
console.log('shot tree_ab');
await browser.close(); server.kill(); process.exit(0);
