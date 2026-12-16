// Session-7 evidence batch 2 — road-centre coordinates only (plaza teleports
// engulf the camera in market stalls).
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

async function snap(name, time, place, waitMs = 2500) {
  await page.goto(`http://localhost:4173/${time ? `?time=${time}` : '/'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// traffic light closeup — north road at plaza edge
await snap('s7b_light', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -60 }, 0);
});
// crowd check — mid road, day
await snap('s7b_crowd', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -75 }, 0.15);
});
// night street
await snap('s7b_night', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -60 }, 0);
});
// shop ring approach — Lakpa garage sits near roads[4]; park on that road
await snap('s7b_shopring', 0.5, () => {
  const g = window.__game;
  const s = g.shops.shops[2];
  g.player.placeAt({ x: s.world.x, y: 0, z: s.world.z - 14 }, 0);
});
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
