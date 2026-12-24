// s56: describe mesh 3063edf7 — bbox, geometry, parents.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4358;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);
const info = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  let target = null;
  g.scene.traverse(o => { if (o.uuid && o.uuid.startsWith('3063edf7')) target = o; });
  if (!target) return 'not found';
  const box = new T.Box3().setFromObject(target);
  const pos = target.geometry.attributes.position;
  // sample spread of vertex positions (local space)
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 500))) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const chain = [];
  let o = target;
  for (let i = 0; i < 5 && o; i++) { chain.push((o.name || o.type) + '#' + o.id); o = o.parent; }
  return {
    verts: pos.count,
    local: { minX: minX.toFixed(1), maxX: maxX.toFixed(1), minY: minY.toFixed(1), maxY: maxY.toFixed(1), minZ: minZ.toFixed(1), maxZ: maxZ.toFixed(1) },
    world: { min: [box.min.x.toFixed(1), box.min.y.toFixed(1), box.min.z.toFixed(1)], max: [box.max.x.toFixed(1), box.max.y.toFixed(1), box.max.z.toFixed(1)] },
    chain: chain.join('<'),
    geo: target.geometry.type,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
server.kill();
process.exit(0);
