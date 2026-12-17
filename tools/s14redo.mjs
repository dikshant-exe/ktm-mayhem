// s14 follow-ups: pagodas were mis-aimed (west pagoda is at z=-69, NORTH of
// the z=-46 road — heading must be PI to face -z); sunset pose landed inside
// the race-gate banner at (0,-30). Chai roof close-up for the white-slab read.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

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

// west pagoda (-69,-69): stand on the z=-46 road, face -z (heading PI)
await snap('s14k_pagoda_west', '/', () => {
  window.__game.player.placeAt({ x: -69, y: 0, z: -42 }, Math.PI);
});
// corner pagoda (-69,69): stand on the z=46 road, face +z (heading 0)
await snap('s14l_pagoda_corner', '/', () => {
  window.__game.player.placeAt({ x: -69, y: 0, z: 50 }, 0);
});
// sunset street WITHOUT the gate: pose at (46,-30) looking down x=46 road? use (-46,-20) h=0
await snap('s14m_sunset_neon2', '/?time=0.71', () => {
  window.__game.player.placeAt({ x: -46, y: 0, z: -20 }, 0.3);
}, 2600);
// chai stop close: 6m from the stall, facing it
await snap('s14n_chai_close', '/', () => {
  window.__game.player.placeAt({ x: 4, y: 0, z: 34 }, Math.PI / 2.2);
}, 1800);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
