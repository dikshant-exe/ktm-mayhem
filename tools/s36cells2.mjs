// s36 cells2: wheel-mesh cells with NO area gate, + cell colours
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4278;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForFunction(() => {
  const A = window.__game.assets;
  return Object.keys(A.carSkins || {}).length > 0;
}, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const src = A._carMap;
  const px = src.px.data, W = src.px.width, cs = W / 16;
  const cellColor = (cx, cy) => {
    const x0 = Math.floor(cx * cs + cs * 0.4), y0 = Math.floor(cy * cs + cs * 0.4);
    let r = 0, g = 0, b = 0, n = 0;
    const span = Math.floor(cs * 0.2);
    for (let y = y0; y < y0 + span; y++) for (let x = x0; x < x0 + span; x++) {
      const i = (y * W + x) * 4;
      r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
    }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  };
  const dump = (t) => {
    const hist = A._carCellHist(t, false, true);
    const rows = [];
    for (const [k, e] of Object.entries(hist)) {
      const [cx, cy] = k.split(',').map(Number);
      const [r, g, b] = cellColor(cx, cy);
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      rows.push({ cell: k, n: e.n, area: +e.area.toFixed(4), rgb: [r, g, b], lum: +((0.299 * r + 0.587 * g + 0.114 * b) / 255).toFixed(2), sat: +(mx === 0 ? 0 : (mx - mn) / mx).toFixed(2) });
    }
    return rows.sort((a, b2) => b2.area - a.area);
  };
  const rep = {};
  rep.sedan = dump(A.cars['sedan']);
  rep.taxi = dump(A.cars['taxi']);
  rep.wheelDefault = dump(A.wheels['wheel-default']);
  rep.wheelDark = dump(A.wheels['wheel-dark']);
  return rep;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
