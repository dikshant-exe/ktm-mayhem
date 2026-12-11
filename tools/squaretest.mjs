import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => {
  window.__game.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6);
});
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/sq_before.png' });
await page.evaluate(() => {
  // hide gameplay markers only
  window.__game.missions.pickup.visible = false;
  window.__game.missions.dropoff.visible = false;
});
await page.waitForTimeout(200);
await page.screenshot({ path: 'shots/sq_after.png' });
await browser.close(); server.kill(); process.exit(0);
