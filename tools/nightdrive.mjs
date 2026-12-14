// Night + street-canyon screenshot survey.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);

// Street canyon: drive north through the blocks for a while, snap twice
await page.keyboard.down('KeyW');
await page.waitForTimeout(7000);
await page.screenshot({ path: 'shots/street_1.png' });
await page.waitForTimeout(4000);
await page.screenshot({ path: 'shots/street_2.png' });
await page.keyboard.up('KeyW');

// Night: jump the clock deep into night, let lamps/neon warm up
await page.evaluate(() => { window.__game.dayNight.time = 0.97; });
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/night_1.png' });
await page.evaluate(() => { window.__game.dayNight.time = 0.45; }); // evening low sun
await page.waitForTimeout(2000);
await page.screenshot({ path: 'shots/dusk_1.png' });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
