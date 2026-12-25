// s61: measure wheel-node world boxes per car model.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4423;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const out = await page.evaluate(() => {
  const g = window.__game;
  const res = [];
  const seen = new Set();
  for (const v of g.vehicles.vehicles) {
    const name = v.mesh.userData.carName || v.kind;
    if (seen.has(name)) continue;
    seen.add(name);
    const gscale = v.mesh.scale.x;
    const wheels = [];
    v.mesh.traverse(o => { if (o.name && o.name.startsWith('wheel-')) wheels.push(o); });
    const box = new g.THREE.Box3(), size = new g.THREE.Vector3();
    const ws = wheels.map(w => { box.setFromObject(w); box.getSize(size); return [+size.x.toFixed(3), +size.y.toFixed(3), +size.z.toFixed(3)]; });
    res.push({ name, gscale: +gscale.toFixed(3), wheels: ws.slice(0, 4) });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
