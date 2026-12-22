// s44 probe: (a) race invite toast must be gone far from the gate;
// (b) ped density on main streets — street_day_eye showed an empty 4-lane road.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4313;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
console.log('goto...');
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
console.log('loaded, waiting for __game');
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
console.log('game up');
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);
console.log('started');

// (a) race invite far from gate
const far = await page.evaluate(() => {
  const g = window.__game;
  const el = [...document.querySelectorAll('div,span,p')].find(e => e.textContent.trim() === 'Race: drive into the ring!' && e.offsetParent);
  const r0 = el ? getComputedStyle(el).display : 'no-element';
  g.player.pos.set(220, 0, 220);
  return new Promise(res => setTimeout(() => {
    const el2 = [...document.querySelectorAll('div,span,p')].find(e => e.textContent.trim() === 'Race: drive into the ring!' && e.offsetParent);
    res({ before: r0, after: el2 ? getComputedStyle(el2).display : 'gone' });
  }, 600));
});
console.log('race invite far probe:', JSON.stringify(far));

// (b) ped census around several main-road points
const census = await page.evaluate(() => {
  const g = window.__game;
  const pts = [[0, -8], [0, 0], [-40, -45], [40, 20], [0, -120], [80, 80], [-120, 40]];
  const out = [];
  for (const [x, z] of pts) {
    let n = 0, nveh = 0;
    for (const p of g.peds.peds ?? []) {
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < 60) n++;
    }
    for (const v of g.vehicles.vehicles ?? []) {
      if (Math.hypot(v.pos.x - x, v.pos.z - z) < 60) nveh++;
    }
    out.push({ x, z, peds60m: n, veh60m: nveh });
  }
  return out;
});
console.log('census:', JSON.stringify(census));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
