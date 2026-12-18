// Lighting diagnosis: same block, south face vs west face vs west face in
// afternoon sun (time=0.55), on foot at street level.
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
// south face of the same east block, noon
await snap('fb4_south_noon', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 69, y: 0, z: 44 }, Math.PI);
});
// west face, afternoon (sun from west)
await snap('fb4_west_pm', '/?time=0.58', () => {
  const g = window.__game;
  g.player.placeAt({ x: 48, y: 0, z: 23 }, Math.PI / 2);
});
// west face, morning for contrast
await snap('fb4_west_am', '/?time=0.25', () => {
  const g = window.__game;
  g.player.placeAt({ x: 48, y: 0, z: 23 }, Math.PI / 2);
});
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
