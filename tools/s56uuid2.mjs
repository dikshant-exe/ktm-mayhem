// s56: raycast the lumps and describe the hit mesh in the same boot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4359;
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
  g.camera.position.set(-160, 2.2, 24);
  g.camera.lookAt(-190, 1.2, 0);
  g.camera.fov = 60;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  rc.setFromCamera(new T.Vector2((150 / 1280) * 2 - 1, 1 - (570 / 720) * 2), g.camera);
  const hit = rc.intersectObjects(g.scene.children, true)[0];
  const o = hit.object;
  const box = new T.Box3().setFromObject(o);
  const pos = o.geometry.attributes.position;
  const n = pos.count;
  const ls = {};
  for (const [k, v] of Object.entries({ minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, minZ: 1e9, maxZ: -1e9 })) ls[k] = v;
  for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 800))) {
    ls.minX = Math.min(ls.minX, pos.getX(i)); ls.maxX = Math.max(ls.maxX, pos.getX(i));
    ls.minY = Math.min(ls.minY, pos.getY(i)); ls.maxY = Math.max(ls.maxY, pos.getY(i));
    ls.minZ = Math.min(ls.minZ, pos.getZ(i)); ls.maxZ = Math.max(ls.maxZ, pos.getZ(i));
  }
  const chain = [];
  let p = o;
  for (let i = 0; i < 6 && p; i++) { chain.push((p.name || p.type) + '#' + p.id); p = p.parent; }
  const mat = o.material;
  return {
    verts: n, geo: o.geometry.type,
    local: Object.fromEntries(Object.entries(ls).map(([k, v]) => [k, +v.toFixed(1)])),
    world: { min: box.min.toArray().map(v => +v.toFixed(1)), max: box.max.toArray().map(v => +v.toFixed(1)) },
    chain: chain.join('<'),
    matCol: mat.color.toArray().map(v => +v.toFixed(3)),
    matName: mat.name || null,
    hasMap: !!mat.map,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
server.kill();
process.exit(0);
