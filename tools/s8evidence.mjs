// Session-8 evidence batch: scenes NOT covered by earlier sessions
// (rain, dusk, skyline, animals, intersection detail, wall-to-wall corners).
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
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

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

// 1. monsoon rain, midday street — never judged since the weather pass
await snap('s8_rain_day', '?rain=1&time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -46 }, 0);
});

// 2. monsoon rain at night — lamp pools + wet look
await snap('s8_rain_night', '?rain=1&time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -60 }, 0);
});

// 3. dusk — alpenglow ridge + warm windows, looking along a road toward plaza
await snap('s8_dusk', '?time=0.82', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -92 }, 0);
});

// 4. skyline view — tall generic blocks from a road centre, midday haze
await snap('s8_skyline', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -138 }, 0);
});

// 5. cows / street animals on the road
await snap('s8_cows', '?time=0.5', () => {
  const g = window.__game;
  const c = g.cows.cows?.[0] || { position: { x: 0, z: -20 } };
  const p = c.position || c.mesh?.position;
  g.player.placeAt({ x: (p.x || 0), y: 0, z: (p.z || 0) - 12 }, 0);
});

// 6. intersection detail — two roads crossing, buildings on all four corners
await snap('s8_crossroad', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: -46 }, 0.6);
});

// 7. wall-to-wall corner — stand at a corner looking down the narrow gap
await snap('s8_narrow', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: -8, y: 0, z: -46 }, 0);
});

// 8. high speed on a long road — speed feel, camera lookahead
await snap('s8_speed', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -120 }, 0);
  if (g.player.vel !== undefined) g.player.vel = g.player.maxSpeed ?? 26;
}, 1200);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
