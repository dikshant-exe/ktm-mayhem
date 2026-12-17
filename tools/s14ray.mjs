// s14: raycast hunt for the free-standing louvered wall at the west temple
// square's south edge (street shots show it at ~(-69,-52), no house behind).
// Casts from the camera pose toward the wall and prints the first hit's
// mesh, material colour/map and geometry bounds.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
const hits = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const ray = new T.Raycaster();
  // stand at the road and cast at the wall band: several rays fanned across
  const out = [];
  const origin = new T.Vector3(-69, 1.6, -44);
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material) meshes.push(o); });
  for (const dz of [-52, -53, -54, -55]) {
    for (const dx of [-76, -72, -69, -66, -62]) {
      ray.set(origin, new T.Vector3(dx - origin.x, 1.2 - origin.y, dz - origin.z).normalize());
      ray.far = 40;
      const h = ray.intersectObjects(meshes, false)
        .filter(x => x.distance > 2 && x.point.y > 0.5 && x.point.y < 9)[0];
      if (h) {
        const m = h.object;
        out.push({
          aim: [dx, dz], d: +h.distance.toFixed(1), pt: h.point.toArray().map(v => +v.toFixed(1)),
          mesh: m.type, name: m.name || '(anon)',
          mat: m.material?.map ? 'MAP' : (m.material?.color?.getHexString?.() || '?'),
          parentType: m.parent?.type,
          bboxMin: m.geometry?.boundingBox?.min.toArray().map(v => +v.toFixed(1)),
          bboxMax: m.geometry?.boundingBox?.max.toArray().map(v => +v.toFixed(1)),
          worldY: +(m.matrixWorld?.elements?.[13] ?? 0).toFixed(1),
        });
      } else out.push({ aim: [dx, dz], hit: null });
    }
  }
  return out;
});
console.log(JSON.stringify(hits, null, 1));
await browser.close(); server.kill(); process.exit(0);
