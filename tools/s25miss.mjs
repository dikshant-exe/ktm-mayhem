// s25 probe e: kit misses / merge fails on a fresh load, plus zoom hunt for
// the grey box w/ red roof (camp at likely lot corners).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4221', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4221/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1500);
const stats = await page.evaluate(() => ({
  merge: window.__mergeStats, kitMiss: window.__kitMiss, mergeErr: window.__mergeErr,
}));
console.log(JSON.stringify(stats, null, 1));
await browser.close(); server.kill(); process.exit(0);
