// s23 tempo geometry probe: world-space extents of a parked tempo's hull,
// window panels, spare wheel and wheels — to find buried glass.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4235;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => /tempo/i.test(v.kind || ''));
  if (!v) return 'no tempo';
  const box = new g.THREE.Box3().setFromObject(v.group || v.mesh || v.model);
  const rel = [];
  const root = v.group || v.mesh || v.model;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const b = new g.THREE.Box3().setFromObject(o);
    const size = b.getSize(new g.THREE.Vector3());
    const ctr = b.getCenter(new g.THREE.Vector3());
    rel.push({
      geo: o.geometry?.type, size: size.x.toFixed(2) + ',' + size.y.toFixed(2) + ',' + size.z.toFixed(2),
      ctr: ctr.x.toFixed(2) + ',' + ctr.y.toFixed(2) + ',' + ctr.z.toFixed(2),
      // relative to the group origin (world minus group world pos)
      relx: (ctr.x - root.position.x).toFixed(2), rely: (ctr.y - root.position.y).toFixed(2), relz: (ctr.z - root.position.z).toFixed(2),
    });
  });
  return { hull: { min: box.min.toArray().map(n => +n.toFixed(2)), max: box.max.toArray().map(n => +n.toFixed(2)) }, groupPos: root.position.toArray().map(n => +n.toFixed(2)), heading: +v.heading.toFixed(2), parts: rel.slice(0, 60) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
