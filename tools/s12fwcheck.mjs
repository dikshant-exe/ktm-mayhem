// s12 verify 3: firework streak trails at night (startChaos -> wait for a
// burst in frame -> snap twice 0.4s apart so streaks show as motion).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.fireworks.startChaos(40);
});
// headless slow-mo: ~13-17s real to first visible burst
await page.waitForTimeout(15000);
await page.screenshot({ path: 'shots/s12fw1.png' });
await page.waitForTimeout(400);
await page.screenshot({ path: 'shots/s12fw2.png' });
console.log('shots taken');
await browser.close(); server.kill(); process.exit(0);
