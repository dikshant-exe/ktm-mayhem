// s36 stepwise probe: replay _carCellHist loop manually per mesh
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4277;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const t = A.cars['sedan'];
  const log = [];
  const cells = {};
  t.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv) return;
    const isWheel = o.name && o.name.startsWith('wheel-');
    log.push({ name: o.name, isWheel, proto: Object.getPrototypeOf(o).constructor.name });
    if (!isWheel) return;
    const uv = o.geometry.attributes.uv;
    const idx = o.geometry.index;
    const tris = idx ? idx.count / 3 : uv.count / 3;
    for (let f = 0; f < tris; f++) {
      const a = idx ? idx.getX(f * 3) : f * 3;
      const u0 = uv.getX(a);
      if (f === 0) log.push({ mesh: o.name, u0, v0: uv.getY(a), tris });
      break; // just sample first tri
    }
  });
  return log;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
