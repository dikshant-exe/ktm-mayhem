// s52 probe 4: raycast from a 3m camera at the parcel box — what's in
// front of it? Also dump its full material state, then shoot with the
// beam hidden.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4326;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const g = window.__game;
  const m = g.missions;
  const box = m.pickup.children.find(c => c.geometry?.type === 'BoxGeometry');
  const mat = box.material;
  const cam = g.camera;
  cam.position.set(m.pickupPos.x - 2.5, 1.3, m.pickupPos.z + 3.5);
  cam.lookAt(m.pickupPos.x, 0.5, m.pickupPos.z);
  cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const ray = new g.THREE.Raycaster();
  const target = box.getWorldPosition(new g.THREE.Vector3());
  ray.set(cam.position.clone(), target.clone().sub(cam.position).normalize());
  let hits = [];
  try {
    hits = ray.intersectObjects([m.pickup], true).map(h => ({
      obj: h.object.type, geo: h.object.geometry?.type,
      dist: +h.distance.toFixed(2),
    }));
  } catch (e) { hits = [{ err: String(e) }]; }
  return {
    boxWorld: target.toArray(), matType: mat.type, matColor: mat.color.getHexString(),
    hasMap: !!mat.map, side: mat.side, transparent: mat.transparent, visible: box.visible,
    parentVisible: box.parent.visible, scale: box.scale.toArray(),
    worldScale: box.getWorldScale(new g.THREE.Vector3()).toArray(),
    renderOrder: box.renderOrder, hits,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);
