// Race circuit sanity: teleport to the start ring + each checkpoint and
// screenshot — several CIRCUIT points aren't on the 46m road grid, so they may
// be buried inside building blocks after the 9x9 expansion.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
// take a drivable car so the chase cam sits at car height
await page.evaluate(() => window.__game.__giveCar?.());
await page.waitForTimeout(600);
const pts = [
  ['start', 0, -30],
  ['cp0', 0, -92],
  ['cp1', 92, -92],
  ['cp2', 92, 0],
  ['cp3', -46, 0],
  ['cp4', -46, -92],
  ['cp5', 0, -92],
];
for (const [name, x, z] of pts) {
  await page.evaluate(([px, pz]) => {
    const g = window.__game;
    if (g.state.driving && g.state.vehicle) {
      g.state.vehicle.pos.set(px, 0, pz);
      g.state.vehicle.vel.set(0, 0, 0);
      g.player.pos.set(px, 0, pz + 3);
    } else {
      g.player.placeAt({ x: px, y: 0, z: pz }, 1.57);
    }
  }, [x, z]);
  await page.waitForTimeout(1200);
  // collision check: how far did physics shove us out of the point?
  const pos = await page.evaluate(() => {
    const g = window.__game;
    const p = g.state.driving && g.state.vehicle ? g.state.vehicle.pos : g.player.pos;
    return [+p.x.toFixed(1), +p.z.toFixed(1)];
  });
  await page.screenshot({ path: `shots/racept_${name}.png` });
  console.log(`${name}: target ${x},${z} -> ended ${pos}`);
}
console.log('done');
await browser.close();
server.kill();
process.exit(0);
