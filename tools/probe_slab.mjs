// Downward raycast at block-interior points: list ALL hits in order.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/?time=10.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const rc = new THREE.Raycaster();
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) meshes.push(o); });
  const pts = [
    ['block 23,-69 near road edge', 38, -57.5],
    ['block 23,-69 centre-ish', 30, -60],
    ['block 23,-69 deep interior', 25, -70],
    ['road V x=46', 46, -60],
    ['block 69,-69', 60, -60],
  ];
  const res = [];
  for (const [name, x, z] of pts) {
    rc.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
    const hits = rc.intersectObjects(meshes, false).slice(0, 4);
    res.push({
      name,
      hits: hits.map(h => {
        const o = h.object;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const bbox = new THREE.Box3().setFromObject(o);
        return {
          y: +h.point.y.toFixed(2), d: +h.distance.toFixed(1),
          color: m && m.color ? '#' + m.color.getHexString() : '?',
          map: !!(m && m.map),
          geo: o.geometry.type,
          bbox: [bbox.min.x, bbox.min.z, bbox.max.x, bbox.max.z].map(v => +v.toFixed(0)),
          instanced: !!o.isInstancedMesh,
        };
      }),
    });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
