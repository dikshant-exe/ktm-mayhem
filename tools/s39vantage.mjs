// find unoccluded camera vantages using city.obstacles footprints:
// sample the segment cam->target every 0.25m; blocked if any sample lands
// inside a building footprint (excluding footprints touching the target)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4305;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const res = await page.evaluate(() => {
  const g = window.__game;
  const obs = g.city.obstacles;
  const blocked = (from, to) => {
    const [x0, , z0] = from, [x1, , z1] = to;
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      // footprints within 2.2m of the target ARE the target (stall, stupa)
      if (Math.abs(x - x1) < 2.2 && Math.abs(z - z1) < 2.2) continue;
      for (const o of obs) {
        if (Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hz) return true;
      }
    }
    return false;
  };
  const free = (p) => {
    for (const o of obs) {
      if (Math.abs(p[0] - o.x) < o.hw + 0.3 && Math.abs(p[2] - o.z) < o.hz + 0.3) return false;
    }
    return true;
  };
  const out = {};
  out.plaza = [[7,2.5,13],[9,2.2,9],[5,2.5,15],[11,3,13],[13,2.5,9],[-5,2.5,13],[9,3,17],[3,2.5,17],[15,2.5,5],[-9,2.5,9],[-3,2.5,17],[9,4,20],[0,2.5,19]]
    .filter(p => free(p) && !blocked(p, [0, 4, 0]));
  out.stall = [[9,1.8,-12.5],[9.5,2,-12],[8.6,1.8,-14],[9,2,-13],[10,1.8,-11],[9.5,1.8,-14.5],[8.8,1.6,-12],[9.2,2.2,-11],[10.5,2,-13],[9,2.4,-15.5]]
    .filter(p => free(p) && !blocked(p, [6.6, 1.0, -12.8]));
  return out;
});
console.log(JSON.stringify(res));
await browser.close(); server.kill(); process.exit(0);
