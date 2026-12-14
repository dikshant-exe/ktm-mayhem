// Confirm: hide macroGround -> white quads gone?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/toggle_before.png' });
await page.evaluate(() => {
  const g = window.__game;
  g.scene.traverse((o) => {
    if (o.isMesh && o.material && o.material.blending === 4 && !o.material.depthWrite && o.geometry?.parameters?.width > 400) o.visible = false;
  });
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/toggle_after.png' });
await browser.close();
server.kill();
process.exit(0);
