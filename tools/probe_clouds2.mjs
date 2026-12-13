// Drive-framed probe: reproduce the scoot1 camera pose, toggle sky children.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
await page.evaluate(() => window.__giveCar && window.__giveCar());
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
const modes = JSON.parse(process.argv[2] || '["all","nosprites","nodome"]');
for (const mode of modes) {
  await page.evaluate((m) => {
    const scene = window.__game.scene;
    scene.traverse((o) => {
      if (o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 420) {
        if (m === 'nodome') { o.visible = false; return; }
        o.visible = true;
        o.children.forEach((c) => { if (c.isSprite || c.isPoints) c.visible = (m !== 'nosprites'); });
      }
    });
  }, mode);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/probe2_${mode}.png` });
}
await browser.close();
server.kill();
process.exit(0);
