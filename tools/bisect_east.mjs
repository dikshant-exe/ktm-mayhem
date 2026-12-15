import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
const spots = [
  ['x46', 46.5, 69, Math.PI / 2],
  ['x44z75', 44, 75, Math.PI / 2],
  ['x40', 40, 69, Math.PI / 2],
  ['corner', 44, 50, -Math.PI / 4],
];
for (const [name, x, z, h] of spots) {
  await page.evaluate(([px, pz, ph]) => {
    window.__game.player.placeAt({ x: px, y: 0, z: pz }, ph);
  }, [x, z, h]);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/bis_${name}.png` });
}
await browser.close(); server.kill(); process.exit(0);
