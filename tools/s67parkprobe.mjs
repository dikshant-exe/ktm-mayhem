// s67 census: parked vehicles vs the kerb line. A body whose XZ footprint
// crosses |dist to road centreline| > ROAD_HALF (5) is riding the footpath.
// Also prints the nearest-to-kerb bodies so marginal cases are visible.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4468;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const roads = g.city.constructor && null; // roads not on __game; read from a parked vehicle's slot instead
  // derive road lines from the parked slots themselves is circular — read from minimap? Use city grid: SPACING 46, roads at multiples.
  // City grid: roads every 46m centred on 0 (9x9 => -184..184). Recover by histogram of parked slots:
  const vs = (g.vehicles.vehicles || []).filter(v => v.mode === 'parked');
  const box = new g.THREE.Box3();
  const rows = [];
  for (const v of vs) {
    box.setFromObject(v.mesh);
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const hx = (box.max.x - box.min.x) / 2, hz = (box.max.z - box.min.z) / 2;
    // distance from nearest grid road centreline (vertical x=k*46 / horizontal z=k*46)
    const gx = Math.round(cx / 46) * 46, gz = Math.round(cz / 46) * 46;
    const dx = Math.abs(cx - gx), dz = Math.abs(cz - gz);
    const vert = dx <= dz;
    const d = vert ? dx : dz;
    const half = vert ? hx : hz; // across-road half extent
    rows.push({ name: v.mesh.userData.carName || '?', d: +d.toFixed(2), half: +half.toFixed(2), over: +(d + half - 5).toFixed(2), cx: +cx.toFixed(1), cz: +cz.toFixed(1), vert });
  }
  rows.sort((a, b) => b.over - a.over);
  return { n: rows.length, worst: rows.slice(0, 12), over: rows.filter(r => r.over > 0.05).length };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
