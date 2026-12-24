// s54 mat probe: what materials do the animal templates carry?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4343;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const g = window.__game;
  const cow = g.cows.cows[0];
  const mats = new Set();
  cow.mesh.traverse(o => {
    if (o.isMesh || o.isSkinnedMesh) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) mats.add(m);
    }
  });
  const dog = g.peds.dogs[0];
  dog.model.traverse(o => {
    if (o.isMesh || o.isSkinnedMesh) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) mats.add(m);
    }
  });
  return [...mats].map(m => ({
    name: m.name, type: m.type, color: m.color && m.color.getHexString(),
    hasMap: !!m.map, hasEmissive: !!m.emissive, emissive: m.emissive && m.emissive.getHexString(),
    cowMat: true,
  }));
});
console.log(JSON.stringify(out, null, 1));
// also: are cow materials shared across cows?
const shared = await page.evaluate(() => {
  const g = window.__game;
  const get = (a) => { const s = new Set(); a.traverse(o => { if (o.isMesh) { const l = Array.isArray(o.material) ? o.material : [o.material]; l.forEach(m => s.add(m)); } }); return s; };
  const a = get(g.cows.cows[0].mesh), b = get(g.cows.cows[1].mesh);
  let overlap = 0;
  for (const m of a) if (b.has(m)) overlap++;
  return { a: a.size, b: b.size, overlap };
});
console.log('SHARED MATS cows0/1:', JSON.stringify(shared));
await browser.close(); server.kill(); process.exit(0);
