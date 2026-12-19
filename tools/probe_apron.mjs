// Identify what surface the tan intersection aprons are: replicate a street
// pose, raycast DOWN at suspect ground points, report mesh/material.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/?time=14&rain=1', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -60 }, 0);
  const rc = new THREE.Raycaster();
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) meshes.push(o); });
  const pts = [
    ['intersection centre', 46, -46],
    ['intersection corner', 50.5, -50.5],
    ['intersection edge N', 46, -40.5],
    ['mid-road', 46, -55],
    ['apron near corner', 51, -44],
    ['road edge', 51.5, -55],
    ['footpath', 52.5, -55],
  ];
  const res = [];
  for (const [name, x, z] of pts) {
    rc.set(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0));
    const hits = rc.intersectObjects(meshes, false);
    if (!hits.length) { res.push({ name, hit: 'none' }); continue; }
    const h = hits[0];
    const o = h.object;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    res.push({
      name, hitDist: +h.distance.toFixed(2),
      mesh: o.name || '(unnamed)',
      parent: o.parent && (o.parent.name || o.parent.type),
      matType: m && m.type,
      color: m && m.color ? '#' + m.color.getHexString() : null,
      hasMap: !!(m && m.map),
      mapRepeat: m && m.map ? m.map.repeat.toArray().map(v => +v.toFixed(2)) : null,
      y: +h.point.y.toFixed(3),
    });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
