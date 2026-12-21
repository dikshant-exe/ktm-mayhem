// s36 deep probe: run _carCellHist directly, per-mesh UV detail for one car
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4276;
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
  const rep = {};
  rep.skinsReady = !!A.carSkins && Object.keys(A.carSkins).length;
  const t = A.cars['sedan'];
  const detail = [];
  t.traverse((o) => {
    if (!o.isMesh) return;
    const uv = o.geometry && o.geometry.attributes.uv;
    detail.push({
      name: o.name,
      hasUV: !!uv,
      uvCount: uv ? uv.count : 0,
      indexed: o.geometry ? !!o.geometry.index : false,
      idxCount: o.geometry && o.geometry.index ? o.geometry.index.count : 0,
    });
  });
  rep.meshes = detail;
  try { rep.histWheel = A._carCellHist(t, true, true); } catch (e) { rep.histWheelErr = e.message; }
  try { rep.histBody = Object.keys(A._carCellHist(t, true, false)).length; } catch (e) { rep.histBodyErr = e.message; }
  return rep;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
