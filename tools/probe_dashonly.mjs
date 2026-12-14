// Probe 8: hide ONLY the center-dash instanced mesh.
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

const info = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  g.scene.traverse((o) => {
    if (o.isInstancedMesh && o.geometry?.parameters?.width === 0.28) {
      o.visible = false;
      found.push({ count: o.count, alloc: o.instanceMatrix.count, pos: o.position.toArray() });
    }
  });
  return found;
});
console.log('dashes:', JSON.stringify(info));
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/dash_hidden.png' });
await browser.close();
server.kill();
process.exit(0);
