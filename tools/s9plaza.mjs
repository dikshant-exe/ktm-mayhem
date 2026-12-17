// s9 plaza night with loadshedding pinned OFF (powerOn=true, timer pinned)
// so lamp judgment isn't confounded by the random blackout state.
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

await snap('s9p_night_east', '?time=0.97', () => {
  const g = window.__game;
  const dn = g.dayNight;
  dn.powerOn = true; dn.powerTimer = 9999;
  g.player.placeAt({ x: 1.5, y: 0, z: 23 }, Math.PI / 2);
});
await snap('s9p_night_onplaza', '?time=0.97', () => {
  const g = window.__game;
  const dn = g.dayNight;
  dn.powerOn = true; dn.powerTimer = 9999;
  g.player.placeAt({ x: 23, y: 0, z: 33 }, Math.PI);
});

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
