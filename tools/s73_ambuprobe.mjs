// s73: probe the Quaternius ambulance template — mesh/material names,
// colors, and world-space bounding boxes — to find the source of the two
// cream squares sitting on the windshield (s73_ambu_front).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4496;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const t = window.__game.assets.qcars['Ambulance'];
  if (!t) return 'NO TEMPLATE';
  const rows = [];
  t.updateMatrixWorld(true);
  t.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const box = new window.__game.THREE.Box3().setFromObject(o);
    const s = o.scale && o.scale.x ? o.scale.x : 1;
    rows.push({
      mesh: o.name || '(unnamed)',
      parent: o.parent && o.parent.name || '',
      mats: mats.map(m => ({ name: m.name || '(unnamed)', color: m.color && '#'+m.color.getHexString(), map: !!m.map })),
      box: { min: box.min.toArray().map(n => +n.toFixed(2)), max: box.max.toArray().map(n => +n.toFixed(2)) },
      tris: o.geometry && o.geometry.index ? o.geometry.index.count / 3 : o.geometry && o.geometry.attributes.position.count / 3,
    });
  });
  return JSON.stringify(rows, null, 1);
});
console.log(out);
await browser.close(); server.kill(); process.exit(0);
