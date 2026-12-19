// s20: list police GLB mesh children (names + local bbox) to find the roof toy pieces
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4351;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const v = g.police._spawnCruiser(new THREE.Vector3(23, 0, 44.5));
  if (!v) return 'no cruiser';
  const rows = [];
  v.mesh.traverse(o => {
    if (o.isMesh) {
      const b = new g.THREE.Box3().setFromObject(o);
      rows.push({ name: o.name || '(unnamed)', parent: o.parent?.name || '-', min: b.min.toArray().map(n => +n.toFixed(2)), max: b.max.toArray().map(n => +n.toFixed(2)), keep: !!o.userData.keep });
    }
  });
  return rows;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
