// Ground-floor survey: several street-level shots in one run.
// Usage: node tools/gfsurvey.mjs <prefix> [time]
// Spots are chosen along Thamel facade lines (blocks 3,4 4,3 5,4 4,5).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const prefix = process.argv[2] || 'gf';
const time = process.argv[3] || '';
const q = new URLSearchParams();
if (time) q.set('time', time);

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:4173/?${q}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);

// [name, x, z, heading]
const spots = [
  ['south_facade', 23, 46, 0],          // south row of block (4,5), faces -Z
  ['corner', 40, 50, -Math.PI / 4],     // SE corner of block (4,5), both rows
  ['north_row', 23, 94, Math.PI],       // north row of block (4,5), faces +Z
  ['generic', -23, -44, 0],             // generic-block street to the south
];
for (const [name, x, z, h] of spots) {
  await page.evaluate(([px, pz, ph]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, ph);
  }, [x, z, h]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/${prefix}_${name}.png` });
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
