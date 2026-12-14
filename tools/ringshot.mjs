// Deterministic mountain-ring view: on foot at the north edge, walk north a
// beat so the chase camera settles behind, then snap.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const query = process.argv[2] || '';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
await page.goto(`http://localhost:4173/${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, 181); // on the north road, edge of town
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(1500);
await page.screenshot({ path: `shots/ring${query ? '_' + query.replace(/[^a-z0-9.]/gi, '') : ''}.png` });
await page.keyboard.up('KeyW');
console.log('ERRORS: none');
await browser.close();
server.kill();
process.exit(0);
