// Session-9 evidence batch: carried-forward items from session 8 +
// never-recently-judged scenes. Night plaza darkness (plaza has no lamps),
// blank cream end walls on cross streets, parked-car/building clip repro,
// plus general harsh-judgment scenes.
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

// 1. NIGHT PLAZA from a road centre — carried forward: "plaza itself has no
//    lamps". View from the west road looking east across the square.
await snap('s9_plaza_night', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, 0);
});

// 2. NIGHT PLAZA rotated 90deg — from the north road looking south.
await snap('s9_plaza_night_b', '?time=0.97', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 1.5 }, Math.PI / 2);
});

// 3. DAY PLAZA for comparison — is the square alive at noon?
await snap('s9_plaza_day', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, 0);
});

// 4. END WALLS: stand on a cross street looking along a lot row — session 8
//    carried forward "blank cream END walls facing cross streets".
await snap('s9_endwalls', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: -23 }, -Math.PI / 2);
});

// 5. END WALLS dusk — blank walls read worst against warm light?
await snap('s9_endwalls_dusk', '?time=0.8', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: -23 }, -Math.PI / 2);
});

// 6. PARKED CARS along kerbs — repro hunt for "parked car clipping a
//    building corner" (seen once, s8scoot_front).
await snap('s9_parked_a', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -46 }, 0);
});

// 7. More parked cars, other kerb.
await snap('s9_parked_b', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: 1.5 }, Math.PI / 2);
});

// 8. Crossroads day — general harsh-judgment anchor scene.
await snap('s9_crossroad', '?time=0.5', () => {
  const g = window.__game;
  g.player.placeAt({ x: 46, y: 0, z: -46 }, 0.6);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
