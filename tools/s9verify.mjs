// s9 verify: end walls from a cross street, generic rows head-on,
// plaza night after the mid-edge lamps.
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

// Cross street view: stand on the n-s road x=46 near a junction, look along
// the street (-z) — end walls of the e-w rows should now carry windows/pipes.
await snap('s9v_endwalls', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 47.5, y: 0, z: 1.5 }, Math.PI);
});
// Generic row head-on from the road it faces.
await snap('s9v_row', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -115 }, Math.PI / 2);
});
// Plaza night — mid-edge lamps should light the square centre.
await snap('s9v_plaza_night', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, Math.PI / 2);
});
// Plaza day — new posts must not clutter the day square.
await snap('s9v_plaza_day', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, Math.PI / 2);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
