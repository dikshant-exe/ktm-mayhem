import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4261;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const A = window.__game.assets;
  return { keys: Object.keys(A.cars || {}).slice(0, 5), sample: A.cars ? Object.keys(A.cars).slice(0,2).map(k => ({ k, type: typeof A.cars[k], keys: A.cars[k] && Object.keys(A.cars[k]).slice(0,8), isObj3d: !!(A.cars[k] && A.cars[k].isObject3D), sceneType: A.cars[k] && A.cars[k].scene ? 'has-scene' : null })) : null };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);
