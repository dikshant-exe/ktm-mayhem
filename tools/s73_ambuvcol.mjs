// s73: check the ambulance glass mesh for vertex colors / extra groups
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4497;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const t = window.__game.assets.qcars['Ambulance'];
  const rows = [];
  t.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    rows.push({ mesh: o.name,
      attrs: Object.keys(g.attributes),
      groups: g.groups ? g.groups.map(gr => ({ start: gr.start, count: gr.count, mat: gr.materialIndex })) : null,
      vcol: g.attributes.color ? 'YES' : 'no',
      matVC: mats.map(m => ({ n: m.name, vertexColors: !!m.vertexColors })),
      nMats: mats.length });
  });
  return JSON.stringify(rows, null, 1);
});
console.log(out);
await browser.close(); server.kill(); process.exit(0);
