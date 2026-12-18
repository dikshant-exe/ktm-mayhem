// Road-fix evidence: intersection markings + seams + mustard patch.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
async function snap(name, url, place, waitMs = 2200) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
// intersection view (same pose as fb1_facade)
await snap('fb9_intersection', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: -60 }, 0);
});
// open dirt + macro overlay region
await snap('fb9_macro', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 100, y: 0, z: 150 }, 0);
});
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
