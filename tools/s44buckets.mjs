// s44: static bucket census — sizes per chunked bucket, to size a hybrid merge.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4297;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const stats = { total: 0, small: 0, med: 0, big: 0, smallGeos: 0, bigGeos: 0, tris: [] };
  g.scene.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    if (o.geometry.type !== 'BufferGeometry') return;
    const n = o.geometry.attributes.position ? o.geometry.attributes.position.count / 3 : 0;
    if (n < 10) return; // ignore tiny probes
    stats.total++;
    const tris = n;
    if (tris < 2000) { stats.small++; stats.smallGeos += tris; }
    else if (tris < 60000) { stats.med++; }
    else { stats.big++; stats.bigGeos += tris; }
  });
  return stats;
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);
