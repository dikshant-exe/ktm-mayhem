// Session-8 follow-ups: grass patches at building bases + blank flank walls
// at lot-row ends (both seen in the s8_cows / s8_rain_day shots).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function snap(name, url, place, waitMs = 2500) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// same spot as s8_rain_day: white building flank on the right + stall row
await snap('s8d_flank', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -46 }, 0);
});

// the s8_cows scene: green grass near the white two-storey building
await snap('s8d_grass', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: -2 }, -0.9);
});

// kerbside parking overlap: the blue car clipping a building corner
await snap('s8d_parked', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: -8, y: 0, z: -60 }, -0.5);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
