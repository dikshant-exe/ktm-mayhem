// s32: identify the pale hoarding-like panels with colored rectangles seen in
// s32_stall_vendor_day / s32_tree_day. Raycast from a matching vantage and
// dump the hit object's name, geometry size, material map/color info.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4248', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:4248/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  // s32_stall_vendor_day vantage: near (-6.6,8) stall, looking at it
  cam.position.set(-6.6 + 6.5, 2.4, 8 + 9.5);
  cam.lookAt(-6.6, 1.6, 8);
  cam.updateMatrixWorld(true);
  const ray = new g.THREE.Raycaster();
  const hits = [];
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  // center ray + 4 sample rays across the panel area
  for (const [nx, ny] of [[0, 0], [-0.3, 0.1], [0.3, 0.1], [-0.15, -0.2], [0.15, -0.2]]) {
    ray.setFromCamera({ x: nx, y: ny }, cam);
    let list = [];
    try { list = ray.intersectObjects(meshes, false); } catch (e) { return 'raycast crash: ' + e.message; }
    const h = list.find(h => h.distance > 2);
    if (!h) { hits.push([nx, ny, 'none']); continue; }
    const o = h.object;
    const geo = o.geometry;
    geo.computeBoundingBox();
    const sz = geo.boundingBox.getSize(new g.THREE.Vector3());
    const wp = h.point;
    hits.push([nx, ny, (o.name || '(noname)'), o.parent?.type, o.parent?.name || '',
      `size ${sz.x.toFixed(1)}x${sz.y.toFixed(1)}x${sz.z.toFixed(1)}`,
      `world (${wp.x.toFixed(1)},${wp.y.toFixed(1)},${wp.z.toFixed(1)}) d=${h.distance.toFixed(1)}`,
      o.material?.type, o.material?.color ? '#' + o.material.color.getHexString() : '',
      o.material?.map ? 'HASMAP ' + (o.material.map.image?.width + 'x' + o.material.map.image?.height) : 'nomap']);
  }
  // also: what stalls/bays exist near (-6.6, 8)?
  const near = [];
  g.scene.traverse(o => {
    if (o.isGroup && Math.abs(o.position.x + 6.6) < 12 && Math.abs(o.position.z - 8) < 12) {
      near.push(`${o.name || '(group noname)'} at (${o.position.x.toFixed(1)},${o.position.z.toFixed(1)}) rot=${o.rotation.y.toFixed(2)} kids=${o.children.length}`);
    }
  });
  return { hits, near };
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
