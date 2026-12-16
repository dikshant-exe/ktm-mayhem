// Session-7 evidence batch: several frozen-time shots in one server run.
// Usage: node tools/s7evidence.mjs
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

async function snap(name, time, place, waitMs = 2500) {
  const q = time ? `?time=${time}` : '/';
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1. shop drive-in ring at ~12m (gameplay approach), day
await snap('s7_shopring', 0.5, () => {
  const g = window.__game;
  const s = g.shops?.shops?.[0];
  const p = s ? s.world : { x: 10, z: 10 };
  g.player.placeAt({ x: p.x, y: 0, z: p.z - 12 }, 0);
});

// 2. traffic light closeup — find a traffic-light pole near the plaza
await snap('s7_light', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 7, y: 0, z: -14 }, 0.4);
});

// 3. crowd check — central road with peds, day
await snap('s7_crowd', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
});

// 4. night street with lamps
await snap('s7_night', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 4, y: 0, z: -18 }, 0);
});

// 5. generic block row — sign legibility at ~30m
await snap('s7_signs30', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -30, y: 0, z: 30 }, -0.7);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
