import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4426;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const dump = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const real = Math.random;
  const real = Math.random; Math.random = () => { Math.random = real; return 0.1; }; // van (one-shot: uuids need live Math.random)
  const v = window.__spawnKind('micro');
  const grp = v.mesh;
  const out = [];
  grp.traverse((o) => {
    const rec = { type: o.type, name: o.name || '', kids: o.children.length };
    if (o.isMesh) {
      rec.geoVerts = o.geometry ? o.geometry.attributes.position.count : 0;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      rec.mat = mats.map(m => m.color ? '#' + m.color.getHexString() : '?').join(',');
    }
    out.push(rec);
  });
  return out;
});
console.log('meshes+objects:', JSON.stringify(dump, null, 0).slice(0, 3000));
console.log('pageerrors:', errors.join(' | ') || 'none');
await browser.close(); server.kill(); process.exit(0);
