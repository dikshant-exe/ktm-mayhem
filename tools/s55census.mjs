// s55 census: what actually lives on an outer street (-184 line) vs a central one?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4345;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const census = await page.evaluate(() => {
  const g = window.__game;
  const pts = [[-184, 0], [0, 0], [-138, 46], [0, 138]];
  const out = {};
  const vehicles = g.vehicles.vehicles;
  const peds = g.peds.peds;
  const dogs = g.peds.dogs;
  const cows = g.cows.cows || g.cows;
  for (const [x, z] of pts) {
    const near = (p, r) => Math.hypot(p.x - x, p.z - z) < r;
    let parked = 0, ai = 0;
    for (const v of vehicles) { if (near(v.pos, 80)) v.mode === 'parked' ? parked++ : ai++; }
    out[`${x},${z}`] = {
      parked80: parked, ai80: ai,
      peds100: peds.filter(p => near(p.pos, 100)).length,
      peds80: peds.filter(p => near(p.pos, 80)).length,
      dogs100: dogs.filter(d => near(d.pos, 100)).length,
      cows80: (cows.length ? cows : []).filter(c => near(c.pos ? c.pos : c, 80)).length,
    };
  }
  out.roads = (g.city ? roadsHint() : 'n/a');
  function roadsHint() { return 'see city.js'; }
  return out;
});
console.log(JSON.stringify(census, null, 1));
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);
