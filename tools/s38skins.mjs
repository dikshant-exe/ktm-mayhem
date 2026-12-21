// s38 probe: carSkins census per model — paint/trim/glass cell counts.
// The s35 two-tone resprays trimSet cells to dark plastic; models with an
// empty trim set respray as one seamless colour (the white sedan-sports).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4284;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const res = {};
  for (const n of A.carNames()) {
    const s = A.carSkins[n] || {};
    res[n] = { paint: (s.paint || []).length, trim: (s.trim || []).length, glass: (s.glass || []).length, trimCells: s.trim || [] };
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);
