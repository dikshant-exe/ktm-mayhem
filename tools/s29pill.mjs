// s29 probe: enter-pill visibility after __giveCar with real loop ticks
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4233', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4233/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const before = await page.evaluate(() => ({
  driving: window.__game.state.driving,
  pill: document.querySelector('#enterHint')?.style.display,
}));
await page.evaluate(() => window.__giveCar());
await page.waitForTimeout(3500); // let the loop tick
const after = await page.evaluate(() => ({
  driving: window.__game.state.driving,
  pill: document.querySelector('#enterHint')?.style.display,
}));
console.log(JSON.stringify({ before, after }));
await browser.close(); server.kill(); process.exit(0);
