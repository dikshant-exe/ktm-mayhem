// Census: do shop drive-in bays overlap building/stall obstacle footprints
// in a fresh city layout? And does a vehicle parked in the bay get shoved?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4317;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('ERR', e.message));
const names = ['paint', 'repair', 'garage'];
for (let run = 0; run < 5; run++) {
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  const out = await page.evaluate((names) => {
    const g = window.__game;
    const obs = g.city.obstacles;
    const res = [];
    for (let i = 0; i < g.shops.shops.length; i++) {
      const s = g.shops.shops[i];
      // obstacle overlaps for a vehicle of radius r parked at the bay centre,
      // EXCLUDING the shop's own footprint obstacle
      const hits = [];
      for (const o of obs) {
        if (o.x === s.pos.x && o.z === s.pos.z - 1.6) continue; // own
        const dx = Math.max(Math.abs(bayOrWorldX(s) - o.x) - o.hw, 0);
        const dz = Math.max(Math.abs(bayOrWorldZ(s) - o.z) - o.hz, 0);
        const d = Math.hypot(dx, dz);
        for (const r of [0.6, 1.1]) if (d < r) hits.push({ r, d: +d.toFixed(2), x: +o.x.toFixed(1), z: +o.z.toFixed(1), hw: +o.hw.toFixed(1), hz: +o.hz.toFixed(1) });
      }
      res.push({ shop: names[i], hits });
    }
    function bayOrWorldX(s) { return s.world.x; }
    function bayOrWorldZ(s) { return s.world.z; }
    return res;
  }, names);
  console.log('load', run, JSON.stringify(out));
}
await browser.close(); server.kill(); process.exit(0);
