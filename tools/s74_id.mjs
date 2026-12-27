import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4497;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const rows = [];
  g.scene.traverse(o => {
    if (!o.material) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    rows.push({
      type: o.geometry && o.geometry.type, name: o.name,
      map: !!m.map, alphaMap: !!m.alphaMap, transparent: !!m.transparent,
      depthWrite: m.depthWrite, color: m.color && m.color.getHexString(),
      pos: [o.position.x.toFixed(1), o.position.y.toFixed(1), o.position.z.toFixed(1)],
      v: o.visible,
    });
  });
  return rows.filter(r => r.map || r.alphaMap || /ring|plane/i.test(r.type || ''));
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
