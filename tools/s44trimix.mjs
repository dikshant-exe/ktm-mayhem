// s44: which static buckets carry the tris? top-20 list, full + visible.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4299;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(2000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const rows = [];
  let fullTotal = 0, visTotal = 0;
  g.scene.traverse(o => {
    if (!o.isMesh || !o.userData.cityStatic) return;
    const pos = o.geometry.attributes.position;
    const tris = pos ? pos.count / 3 : 0;
    fullTotal += tris;
    if (o.visible) visTotal += tris;
    const m = o.material;
    rows.push({
      tris: Math.round(tris),
      vis: o.visible ? 1 : 0,
      kind: m.type,
      color: m.color ? m.color.getHexString() : '-',
      map: !!(m.map),
      emissive: m.emissiveIntensity || 0,
      metal: m.metalness || 0,
    });
  });
  rows.sort((a, b) => b.tris - a.tris);
  return { fullTotal: Math.round(fullTotal), visTotal: Math.round(visTotal), meshCount: rows.length, top: rows.slice(0, 20) };
});
console.log(JSON.stringify(out, null, 1).slice(0, 3000));
await browser.close(); server.kill(); process.exit(0);
