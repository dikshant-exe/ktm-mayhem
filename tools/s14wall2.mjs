// s14b: identify the tall white louvered wall at the west square north edge.
// Rays from the road aimed HIGH (y 2-6) across z=-46..-56, wide x fan.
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
  const out = [];
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material) meshes.push(o); });
  const origin = new T.Vector3(-69, 1.6, -44);
  for (const dz of [-48, -50, -52]) {
    for (const dx of [-79, -75, -69, -63, -59]) {
      for (const ty of [2.5, 4.5, 6.5]) {
        ray.set(origin, new T.Vector3(dx - origin.x, ty - origin.y, dz - origin.z).normalize());
        ray.far = 45;
        const h = ray.intersectObjects(meshes, false)
          .filter(x => x.distance > 2 && x.point.y > 0.5 && x.point.y < 9)[0];
        if (h) {
          const m = h.object;
          out.push({
            aim: [dx, dz, ty], d: +h.distance.toFixed(1),
            pt: h.point.toArray().map(v => +v.toFixed(1)),
            name: m.name || '(anon)',
            mat: m.material?.map ? 'MAP' : (m.material?.color?.getHexString?.() || '?'),
            emissive: m.material?.emissive?.getHexString?.(),
            bbMin: m.geometry?.boundingBox?.min.toArray().map(v => +v.toFixed(1)),
            bbMax: m.geometry?.boundingBox?.max.toArray().map(v => +v.toFixed(1)),
            // world position via matrixWorld
            wpos: [ +(m.matrixWorld.elements[12]).toFixed(1), +(m.matrixWorld.elements[13]).toFixed(1), +(m.matrixWorld.elements[14]).toFixed(1) ],
            scale: m.matrixWorld ? [m.matrixWorld.elements[0], m.matrixWorld.elements[5], m.matrixWorld.elements[10]].map(v => +v.toFixed(2)) : null,
          });
        }
      }
    }
  }
  return out;
});
console.log(JSON.stringify(hits, null, 1));
await browser.close(); server.kill(); process.exit(0);
