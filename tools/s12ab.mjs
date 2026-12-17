// A/B the s12j dawn-rain pose: neon trim strips were vivid magenta before.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?rain=1&time=0.3', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => { window.__game.player.placeAt({ x: 0, y: 0, z: -46 }, Math.PI / 2); });
await page.waitForTimeout(1800);
await page.screenshot({ path: 'shots/s12ab_dawn_after.png' });
console.log('shot');
await browser.close(); server.kill(); process.exit(0);
