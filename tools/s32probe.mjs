// s32 probes: (1) identify the floating black shards near the vendor stall;
// (2) list ALL InstancedMeshes so the tree probe can filter properly;
// (3) identify the purple noon signboard's material bucket.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4246;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

// freeze sim for a stable shot
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

const stall = await page.evaluate(() => {
  const g = window.__game;
  const groups = g.market?.groups || [];
  const p = new g.THREE.Vector3();
  groups[0]?.getWorldPosition(p);
  return [p.x, p.z];
});
console.log('stall0', JSON.stringify(stall));

const out = await page.evaluate(([sx, sz]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(sx + 3.4, 1.6, sz + 9);
  cam.lookAt(sx, 1.3, sz);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);

  // collect meshes for raycast
  const meshes = [];
  g.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const ray = new g.THREE.Raycaster();
  // the shards sit around screen ~ (0.40,0.88)-(0.55,0.95) in the s32 shot
  const hits = [];
  for (const [nx, ny] of [[0.42, 0.88], [0.46, 0.9], [0.5, 0.92], [0.44, 0.86]]) {
    ray.setFromCamera({ x: nx * 2 - 1, y: -(ny * 2 - 1) }, cam);
    let hs = [];
    try { hs = ray.intersectObjects(meshes, false); } catch (e) { hs = []; }
    if (hs.length) hits.push({ nx, ny, name: hs[0].object.name || '(unnamed)', type: hs[0].object.type, dist: +hs[0].distance.toFixed(2), mat: hs[0].object.material?.color?.getHexString?.() || (hs[0].object.material?.map ? 'textured' : '?'), matName: hs[0].object.material?.name || '' });
    else hits.push({ nx, ny, miss: true });
  }

  // instanced mesh census
  const instanced = [];
  g.scene.traverse((o) => {
    if (!o.isInstancedMesh) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    instanced.push({
      count: o.count,
      h: +(bb.max.y - bb.min.y).toFixed(1),
      w: +(bb.max.x - bb.min.x).toFixed(1),
      mat: o.material?.name || o.material?.type,
      color: o.material?.color?.getHexString?.() || '',
      pos0: (() => { const m = new g.THREE.Matrix4(); o.getMatrixAt(0, m); const v = new g.THREE.Vector3(); m.decompose(v, new g.THREE.Quaternion(), new g.THREE.Vector3()); return [+v.x.toFixed(0), +v.z.toFixed(0)]; })(),
    });
  });

  // purple sign probe: screen pos of the ATTE sign ~ (0.18, 0.28)
  const ray2 = new g.THREE.Raycaster();
  ray2.setFromCamera({ x: 0.18 * 2 - 1, y: -(0.28 * 2 - 1) }, cam);
  let signHit = null;
  try {
    const hs = ray2.intersectObjects(meshes, false);
    if (hs.length) {
      const o = hs[0].object;
      signHit = { name: o.name, matType: o.material?.type, matColor: o.material?.color?.getHexString?.(), hasMap: !!o.material?.map, matName: o.material?.name };
    }
  } catch (e) { signHit = { err: e.message }; }

  return { hits, instanced, signHit };
}, [stall[0], stall[1]]);
console.log('shard rays:', JSON.stringify(out.hits, null, 1));
console.log('instanced census:', JSON.stringify(out.instanced, null, 1));
console.log('sign:', JSON.stringify(out.signHit));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
