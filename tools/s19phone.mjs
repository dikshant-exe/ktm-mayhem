// s19: phone-profile screenshot sanity check (perf census dropped 4x vs s18
// band — confirm the phone render isn't missing content).
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4331;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ ...devices['iPhone 13'] });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
writeFileSync('shots/s19phone.png', await page.screenshot());
console.log('shot s19phone');
await browser.close(); server.kill(); process.exit(0);
