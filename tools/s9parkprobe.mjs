// s9 probe: deterministic repro hunt for "parked car clipping a building
// corner" (carried forward from session 8). Census every parked vehicle
// footprint against every building obstacle AABB in the live scene, and
// dump the worst overlaps with coordinates so a shot can be framed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2500);

const report = await page.evaluate(() => {
  const g = window.__game;
  const obs = g.city.obstacles;
  const out = [];
  for (const v of g.vehicles.vehicles) {
    if (v.mode !== 'parked') continue;
    // Vehicle footprint: conservative circle from half-length
    const r = (v.halfLength || 2.2) * 0.85;
    for (const o of obs) {
      const cx = Math.max(o.x - o.hw, Math.min(v.pos.x, o.x + o.hw));
      const cz = Math.max(o.z - o.hz, Math.min(v.pos.z, o.z + o.hz));
      const dx = v.pos.x - cx, dz = v.pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < r) out.push({
        kind: v.kind, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1),
        head: +(v.heading || 0).toFixed(2), r: +r.toFixed(2), d: +d.toFixed(2),
        ox: o.x, oz: o.z, hw: +o.hw.toFixed(1), hz: +o.hz.toFixed(1),
      });
    }
  }
  return { count: out.length, hits: out.slice(0, 24) };
});
console.log(JSON.stringify(report, null, 1));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
