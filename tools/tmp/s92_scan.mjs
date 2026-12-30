// s92d: run clearShopSpot's footprint test across EVERY road anchor and
// both mid-block alongs, report which anchors find real pockets.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => window.__pump ? window.__pump(10) : null);

const res = await page.evaluate(() => {
  const g = window.__game;
  // Re-run the exact s92 search (rotated footprint, two margin passes)
  // against the city's obstacle list for every road anchor.
  const roads = [-184, -138, -92, -46, 0, 46, 92, 138, 184]; // city.js roads
  const ROAD_HALF = 5, margin = 1.3, bodyHalf = 2.9, zLo = -2.0, zHi = 5.7;
  const obstacles = g.city.obstacles;
  if (!obstacles) return 'no obstacles exported';
  const clear = (x, z, side, m) => {
    for (const r of roads) if (Math.abs(z - r) < ROAD_HALF + 5) return false;
    const xLo = side > 0 ? zLo : -zHi;
    const xHi = side > 0 ? zHi : -zLo;
    const wHalf = bodyHalf + m;
    for (const o of obstacles) {
      const dxLo = (x + xLo) - (o.x + o.hw);
      const dxHi = (o.x - o.hw) - (x + xHi);
      const dzLo = (z - wHalf) - (o.z + o.hz);
      const dzHi = (o.z - o.hz) - (z + wHalf);
      if (dxLo < 0 && dxHi < 0 && dzLo < 0 && dzHi < 0) return false;
    }
    return true;
  };
  const out = [];
  for (let ri = 1; ri < roads.length - 1; ri++) {
    const roadX = roads[ri];
    for (const along of [roads[1] + 23, 0, roads[roads.length - 2] - 23]) {
      const hits = [];
      for (const m of [margin, 0]) {
        for (let off = 0; off <= 60 && !hits.length; off += 4) {
          for (const al of (off === 0 ? [along] : [along + off, along - off])) {
            for (const side of [1, -1]) {
              const x = roadX + side * (ROAD_HALF + 3.2);
              if (clear(x, al, side, m)) { hits.push({ x: +x.toFixed(1), z: al, side, m }); break; }
            }
            if (hits.length) break;
          }
        }
      }
      out.push({ roadX, along, found: hits[0] || null });
    }
  }
  return out;
});
console.log(JSON.stringify(res, (k, v) => v, 1).slice(0, 3000));
await browser.close(); server.kill(); process.exit(0);
