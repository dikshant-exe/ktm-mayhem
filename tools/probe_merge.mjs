import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
const logs = [];
page.on('console', m => logs.push(m.text()));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(2000);
const stats = await page.evaluate(() => ({
  merge: window.__mergeStats, mergeErr: window.__mergeErr, probe: window.__thamelProbe
}));
console.log(JSON.stringify(stats, null, 1));
console.log('PROBE LOGS:', logs.filter(l => l.startsWith('PROBE')).slice(0, 10).join('\n'));
await browser.close(); server.kill(); process.exit(0);
