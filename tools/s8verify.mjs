// Session-8 verification shots: rain day, rain night, on-foot night torch.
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

async function snap(name, url, place, waitMs = 6000) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// rain day — longer wait so the road/puddle wetness fully ramps
await snap('s8b_rain_day', '?rain=1&time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -46 }, 0);
});

// rain day on a HORIZONTAL road (wet tint was V-roads only before)
await snap('s8b_rain_hroad', '?rain=1&time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: 1.5 }, 0.5);
});

// rain night — streaks should glow, lamp pools read as lamps
await snap('s8b_rain_night', '?rain=1&time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -60 }, 0);
});

// night torch closeup — the former white flood
await snap('s8b_torch', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -92 }, 0);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
