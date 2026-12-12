import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4177', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
await page.goto('http://localhost:4177/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  await page.evaluate((hd) => {
    const g = window.__game;
    g.player.placeAt({ x: 0, y: 0, z: 0 }, hd);
  }, h);
  await page.waitForTimeout(1200);
  const cam = await page.evaluate(() => {
    const g = window.__game;
    const t = g.camera.getWorldDirection(g.focus().pos.clone().set(0, 0, 0) && g.camera.position.clone().set(0, 0, 0));
    return { x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +t.z.toFixed(2) };
  });
  console.log('heading', h.toFixed(2), 'camdir', JSON.stringify(cam));
}
await browser.close(); server.kill(); process.exit(0);
