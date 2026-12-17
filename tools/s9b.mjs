// s9b: correct-headed shots. Plaza faces east (+x) from the west road, and
// the house-front bulge near (-10.9,-145.8) / (-13.7,-141.7).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function snap(name, url, place, waitMs = 2800) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// Plaza from the west road, looking EAST at the square (forward = sin h, cos h)
await snap('s9b_plaza_night_east', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, Math.PI / 2);
});
// Plaza from the north road, looking SOUTH (+z)
await snap('s9b_plaza_night_south', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 1.5 }, 0);
});
// House-front bulge: stand on road z=-138 near x=-13.7 looking at the wall
// that pokes into the street. Forward (-1,0) is west.
await snap('s9b_bulge', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: -13.7, y: 0, z: -141.7 + 4 }, Math.PI);
}, 2000);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
