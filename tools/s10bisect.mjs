// s10 bisect: repro the giant pale blob (player standing on a fresh pickup
// point) and hide one suspect group per shot to find what renders it.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, body, waitMs = 1600) {
  await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  const info = await page.evaluate(`(() => {
    const g = window.__game;
    const m = g.missions.pickup.position;
    ${body}
    g.player.placeAt({ x: m.x, y: 0, z: m.z }, Math.PI / 2);
    return [m.x.toFixed(1), m.z.toFixed(1)];
  })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, info);
}

await snap('s10pc_all', '');
await snap('s10pc_noarrow', `g.missions.arrow.visible = false;`);
await snap('s10pc_nomarkers', `g.missions.pickup.visible = false; g.missions.dropoff.visible = false;`);
await snap('s10pc_norace', `g.races.ring.visible = false;`);
await snap('s10pc_bare', `
  g.missions.arrow.visible = false;
  g.missions.pickup.visible = false;
  g.missions.dropoff.visible = false;
  g.races.ring.visible = false;`);
console.log('done');
await browser.close(); server.kill(); process.exit(0);
