import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4295;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const hits = [];
  g.scene.traverse(o => {
    if (o.isMesh && /pagoda|temple|gajur|cella|torana/i.test(o.name)) hits.push({ n: o.name, p: [o.getWorldPosition(new g.THREE.Vector3()).x.toFixed(1), o.getWorldPosition(new g.THREE.Vector3()).z.toFixed(1)] });
  });
  // also scan static group for a mesh near y>3 with the pagoda roof material... fallback: list named groups
  const named = new Set();
  g.scene.traverse(o => { if (o.name && !/^\d/.test(o.name)) named.add(o.name); });
  return { hits: hits.slice(0, 20), named: [...named].slice(0, 60) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
