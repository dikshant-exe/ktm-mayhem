import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4428;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const info = await page.evaluate(() => {
  const g = window.__game;
  const sizes = {};
  const caseMats = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.material && o.material.map) {
      const img = o.material.map.image;
      const s = img ? img.width + 'x' + img.height : 'nopic';
      sizes[s] = (sizes[s] || 0) + 1;
      if (s === '128x128') caseMats.push({ matName: o.material.name, color: o.material.color && o.material.color.getHexString() });
    }
  });
  return { sizes, caseMats: caseMats.slice(0, 5) };
});
console.log(JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);
