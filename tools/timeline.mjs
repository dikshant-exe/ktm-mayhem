import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=12', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6);
  g.renderer.setPixelRatio = () => {};
});
for (const t of [400, 800, 1200, 1600, 2200, 3000]) {
  await page.waitForTimeout(t === 400 ? 400 : t - (t === 800 ? 400 : t === 1200 ? 800 : t === 1600 ? 1200 : t === 2200 ? 1600 : 2200));
  await page.screenshot({ path: `shots/tl_${t}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
