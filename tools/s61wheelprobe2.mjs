// s61: per-model body-lowest vs hub height — how far can the body drop?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4424;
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
    const box = new g.THREE.Box3(), size = new g.THREE.Vector3(), c = new g.THREE.Vector3();
    let hubY = null, hubX = null, wr = null;
    v.mesh.traverse(o => {
      if (o.name && o.name.startsWith('wheel-') && hubY === null) {
        box.setFromObject(o); box.getCenter(c);
        hubY = +c.y.toFixed(3); hubX = +Math.abs(c.x).toFixed(3);
        box.getSize(size);
        wr = +(size.y / 2).toFixed(3);
      }
    });
    // body-lowest: boxes of non-wheel meshes
    let bodyMin = null;
    v.mesh.traverse(o => {
      if (!o.isMesh) return;
      for (let p = o; p !== v.mesh; p = p.parent) if (p.name && String(p.name).startsWith('wheel')) return;
      box.setFromObject(o);
      if (bodyMin === null || box.min.y < bodyMin) bodyMin = +box.min.y.toFixed(3);
    });
    res.push({ name, hubY, wheelR: wr, hubX, bodyMin, dropRoom: +(hubY - wr - (bodyMin ?? 0)).toFixed(3) });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
