// s36 cells probe: wheel-mesh cell histogram + original cell colours per car
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4274;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.waitForFunction(() => {
  const A = window.__game.assets;
  return A.carWheelSkins && Object.keys(A.carSkins || {}).length > 0;
}, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  // replicate cellColor: sample the shared 512 atlas at each cell center
  const src = A._carMap;
  const px = src.px.data, W = src.px.width, cs = W / 16;
  const cellColor = (cx, cy) => {
    const x = Math.min(W - 1, Math.floor(cx * cs + cs / 2));
    const y = Math.min(W - 1, Math.floor(cy * cs + cs / 2));
    const i = (y * W + x) * 4;
    return [px[i], px[i + 1], px[i + 2]];
  };
  const report = {};
  report.carWheelSkins = A.carWheelSkins;
  for (const [name, t] of Object.entries(A.cars)) {
    const hist = A._carCellHist(t, true, true);
    const rows = [];
    for (const [k, e] of Object.entries(hist)) {
      const [cx, cy] = k.split(',').map(Number);
      const [r, gg, b] = cellColor(cx, cy);
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      rows.push({ cell: k, n: e.n, area: +e.area.toFixed(4), rgb: [r, gg, b], lum: +((0.299 * r + 0.587 * gg + 0.114 * b) / 255).toFixed(2), sat: +(mx === 0 ? 0 : (mx - mn) / mx).toFixed(2) });
    }
    if (Object.keys(hist).length) report[name] = rows.sort((a, b2) => b2.area - a.area).slice(0, 8);
  }
  // standalone wheel files too
  report._wheelFiles = Object.keys(A.wheels);
  return report;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
