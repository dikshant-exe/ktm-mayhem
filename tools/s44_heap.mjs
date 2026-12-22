// Heap cost of the ped crowd (memory headroom check before raising counts).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4314;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const heap = await page.evaluate(() => {
  const g = window.__game;
  const n = g.peds.peds.length;
  const perf = performance.memory || {};
  // rough per-ped: count unique geometries vs clones
  const geos = new Set();
  for (const p of g.peds.peds) p.model.traverse(o => { if (o.geometry) geos.add(o.geometry); });
  return {
    peds: n, uniqueGeos: geos.size,
    heapMB: perf.usedJSHeapSize ? Math.round(perf.usedJSHeapSize / 1048576) : 'n/a',
    jsHeapCapMB: perf.jsHeapSizeLimit ? Math.round(perf.jsHeapSizeLimit / 1048576) : 'n/a',
  };
});
console.log(JSON.stringify(heap));
await browser.close();
server.kill();
process.exit(0);
