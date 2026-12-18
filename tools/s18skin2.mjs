import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4223', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4223/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const res = {};
  for (const name of ['sedan', 'taxi', 'suv', 'van']) {
    const s = A.carSkins[name];
    const hist = A._carCellHist(A.cars[name]);
    const lineCells = Object.entries(hist).filter(([k, e]) => e.n >= 10 && e.area < 1e-4).map(([k, e]) => k + ':' + e.n);
    res[name] = { paint: s.paint, glass: s.glass, lineCells };
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
