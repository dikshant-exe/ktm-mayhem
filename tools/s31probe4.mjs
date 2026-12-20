import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4243', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4243/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const g = window.__game;
  const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && (v.kind === 'micro' || v.kind === 'van'));
  const v = list[0];
  const target = new g.THREE.Vector3(v.pos.x, 1.3, v.pos.z);
  const ray = new g.THREE.Raycaster();
  g.scene.updateMatrixWorld(true);
  const meshes = [];
  g.scene.traverse((o) => {
    if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o);
  });
  const out = { van: [v.pos.x, v.pos.z], nMeshes: meshes.length, tries: [] };
  for (const az of [1.57, -1.57, 0]) {
    for (const y of [1.6, 2.6]) {
      const from = new g.THREE.Vector3(target.x + Math.sin(az) * 5.5, y, target.z + Math.cos(az) * 5.5);
      const dir = new g.THREE.Vector3().subVectors(target, from);
      const d = dir.length();
      ray.set(from, dir.clone().normalize());
      ray.far = d - 0.8;
      let hits = [];
      try { hits = ray.intersectObjects(meshes, false); } catch (e) { out.tries.push({ az, y, err: e.message }); continue; }
      out.tries.push({ az, y, n: hits.length, first: hits[0] ? { d: +hits[0].distance.toFixed(2), type: hits[0].object.geometry?.type, name: hits[0].object.name } : null });
    }
  }
  return out;
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); server.kill(); process.exit(0);
