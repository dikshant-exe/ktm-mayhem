// Session 15 evidence: the two carried-forward defects —
// (1) stupa dome "egg-read" from plaza distance, (2) race banner text crop.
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

async function snap(name, url, place, waitMs = 3200) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// Stupa from plaza distance — the carried-forward "smooth egg" verdict pose
await snap('s15_stupa_south', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 36 }, Math.PI);
});
// Quarter turn so the sun isn't flat on the facade
await snap('s15_stupa_west', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 12, y: 0, z: 33 }, Math.PI / 2);
});
// Wide: whole silhouette from the kora ring
await snap('s15_stupa_far', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 23, y: 0, z: 44 }, Math.PI);
});
// Race start gate banner — gate sits at (0,-30); stand back on the road
await snap('s15_banner', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -14 }, 0);
});
// Banner head-on close
await snap('s15_banner_close', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 3, y: 0, z: -24 }, 0);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
