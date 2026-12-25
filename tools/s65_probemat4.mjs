import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4431;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const info = await page.evaluate(() => {
  const g = window.__game;
  const seen = new Set();
  const canvases = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.material && o.material.map) {
      const img = o.material.map.image;
      if (img && img.width === 128 && img.height === 128 && img.getContext && !seen.has(img)) {
        seen.add(img);
        const ctx = img.getContext('2d');
        const d = ctx.getImageData(64, 58, 1, 1).data;
        canvases.push({ at64_58: [d[0], d[1], d[2]], corner: ctx.getImageData(2, 2, 1, 1).data[3] });
      }
    }
  });
  return { n: canvases.length, canvases };
});
console.log(JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);
