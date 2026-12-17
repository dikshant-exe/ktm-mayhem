// s12: stall back-panel billow check — same pose as the s12b evidence shot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => { window.__game.player.placeAt({ x: 0, y: 0, z: -18 }, Math.PI / 2); });
await page.waitForTimeout(1800);
await page.screenshot({ path: 'shots/s12stall_after.png' });
console.log('shot');
await browser.close(); server.kill(); process.exit(0);
