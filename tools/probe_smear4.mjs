// Probe 4: raycast the exact bright-quad pixels, dump geometry + uv.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  // pixel coords (1280x720) of the two bright quads
  const px = [[370, 635], [1000, 635], [640, 690]];
  const hits = [];
  for (const [X, Y] of px) {
    const nx = (X / 1280) * 2 - 1, ny = -((Y / 720) * 2 - 1);
    ray.setFromCamera(new THREE.Vector2(nx, ny), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true).slice(0, 4).map((h) => {
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      const geo = h.object.geometry;
      let uv = null;
      if (geo && h.uv && geo.attributes.uv) {
        uv = { u: +h.uv.x.toFixed(3), v: +h.uv.y.toFixed(3) };
      }
      return {
        d: +h.distance.toFixed(1),
        type: h.object.type,
        mat: m ? m.type + ' #' + (m.color ? m.color.getHexString() : '?') + (m.map ? ' mapped rep=' + m.map.repeat.x + ',' + m.map.repeat.y + ' rot=' + m.map.rotation : '') : null,
        geoParams: geo && geo.parameters ? JSON.stringify(geo.parameters) : null,
        uv,
        worldPos: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(2), z: +h.point.z.toFixed(1) },
      };
    });
    hits.push({ px: [X, Y], arr });
  }
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);
