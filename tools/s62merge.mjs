import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4427;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('console', m => { if (m.text().startsWith('mergeDebugBucketsJson')) console.log(m.text().slice(0, 2400)); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); window.__mergeDebug = true; });
await page.waitForTimeout(400);
// fresh spawns trigger the merge debug (constructor loop already ran)
await page.evaluate(() => { const real = Math.random; const real = Math.random; Math.random = () => { Math.random = real; return 0.1; }; window.__spawnKind('micro'); Math.random = real; });
await page.waitForTimeout(400);
await browser.close(); server.kill(); process.exit(0);
