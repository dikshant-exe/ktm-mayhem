import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4203', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4203/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const res = {};
  for (const name of ['taxi', 'sedan']) {
    const t = A.cars[name];
    const cells = {};
    t.traverse((o) => {
      if (!o.isMesh || (o.name && o.name.startsWith('wheel'))) return;
      const geo = o.geometry;
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      if (!uv) return;
      // world-ish bbox to locate windshield: upper-front region
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const sz = bb.max.clone().sub(bb.min);
      for (let i = 0; i < pos.count; i++) {
        const y = (pos.getY(i) - bb.min.y) / sz.y;
        const z = (pos.getZ(i) - bb.min.z) / sz.z;
        if (y > 0.55 && z > 0.6) { // cabin height, front half
          const cx = Math.min(15, Math.floor(uv.getX(i) * 16));
          const cyRaw = Math.min(15, Math.floor(uv.getY(i) * 16));
          const k = cx + ',' + cyRaw;
          cells[k] = (cells[k] || 0) + 1;
        }
      }
    });
    res[name] = { skinGlass: A.carSkins[name].glass, windshieldUvCells: cells };
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
