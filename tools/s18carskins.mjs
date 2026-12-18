// s18: dump per-car atlas cell classification — which cells are paint/glass,
// and the color of every cell with area >= 8 — to tune glass detection.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', '--port', '4187', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 4000));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message.slice(0, 200)));
await page.goto('http://localhost:4187/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const res = {};
  for (const [name, t] of Object.entries(A.cars)) {
    const hist = A._carCellHist(t);
    const rows = [];
    for (const [k, area] of Object.entries(hist)) {
      if (area < 1) continue;
      const [cx, cy] = k.split(',').map(Number);
      // reuse Assets' own sampling via a tiny inline copy: read px from _carMap
      const cs = A._carMap.px.width / 16;
      const x0 = Math.floor(cx * cs + cs * 0.4), y0 = Math.floor((15 - cy) * cs + cs * 0.4);
      let r = 0, g = 0, b = 0, n = 0;
      const span = Math.floor(cs * 0.2);
      for (let y = y0; y < y0 + span; y++) for (let x = x0; x < x0 + span; x++) {
        const i = (y * A._carMap.px.width + x) * 4;
        r += A._carMap.px.data[i]; g += A._carMap.px.data[i + 1]; b += A._carMap.px.data[i + 2]; n++;
      }
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
      const skin = A.carSkins[name] || { paint: [], glass: [] };
      rows.push({ cell: k, area, rgb: [r, g, b], paint: skin.paint.includes(k), glass: skin.glass.includes(k) });
    }
    res[name] = rows.sort((a, b) => b.area - a.area);
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
