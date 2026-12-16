// Live-loop A/B: does the black diamond vanish when sun.castShadow=false?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 55, y: 0, z: 55 }, 0.78));
await page.waitForTimeout(2500);
for (const tag of ['sh_on', 'sh_off', 'sh_on2']) {
  await page.evaluate((off) => {
    const g = window.__game;
    const sun = g.scene.children.find(c => c.isDirectionalLight && c.castShadow !== undefined && c.shadow);
    sun.castShadow = !off;
    sun.shadow.needsUpdate = true;
  }, tag.endsWith('off'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `shots/shadow_${tag}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
