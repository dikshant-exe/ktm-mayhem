// s49 probe3: identify the exact plaza brick mesh + its face size, so the
// 2x brick-scale suspicion can be confirmed numerically.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4316;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
const info = await page.evaluate(() => {
  const g = window.__game;
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
  const ray = new g.THREE.Raycaster();
  const down = new g.THREE.Vector3(0, -1, 0);
  const out = [];
  for (const [x, z] of [[-55, -55], [-46, -46], [69, 69], [-69, -69], [23, 44]]) {
    ray.set(new g.THREE.Vector3(x, 60, z), down);
    const h = ray.intersectObjects(list, false)[0];
    if (!h) { out.push({ x, z, none: true }); continue; }
    const g2 = h.object.geometry;
    const bb = g2.boundingBox || (g2.computeBoundingBox(), g2.boundingBox);
    const sz = new g.THREE.Vector3(); bb.getSize(sz);
    const wp = new g.THREE.Vector3(); h.object.getWorldPosition(wp);
    const scl = new g.THREE.Vector3(); h.object.getWorldScale(scl);
    out.push({
      x, z, hitY: +h.point.y.toFixed(2),
      geoType: g2.type,
      params: g2.parameters ? { w: g2.parameters.width, h: g2.parameters.height, r: g2.parameters.radius } : null,
      bboxSize: [+sz.x.toFixed(1), +sz.y.toFixed(1), +sz.z.toFixed(1)],
      worldPos: [+wp.x.toFixed(1), +wp.y.toFixed(1), +wp.z.toFixed(1)],
      scale: [+scl.x.toFixed(2), +scl.y.toFixed(2), +scl.z.toFixed(2)],
      repeat: h.object.material?.map ? [+h.object.material.map.repeat.x.toFixed(2), +h.object.material.map.repeat.y.toFixed(2)] : null,
    });
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
server.kill();
