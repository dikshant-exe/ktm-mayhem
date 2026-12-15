// What geometry swallows the camera at (44, 69)? List meshes whose world AABB
// contains the point, plus anything within 4m.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const scene = window.__game.scene;
  const T = window.__game.scene.constructor; // three is bundled; use plain math instead
  const px = 44, py = 1.5, pz = 69;
  const contains = (b, x, y, z) => x >= b.min.x && x <= b.max.x && y >= b.min.y && y <= b.max.y && z >= b.min.z && z <= b.max.z;
  const dist = (b, x, y, z) => {
    const dx = Math.max(b.min.x - x, 0, x - b.max.x);
    const dy = Math.max(b.min.y - y, 0, y - b.max.y);
    const dz = Math.max(b.min.z - z, 0, z - b.max.z);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };
  const out = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const bb = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
    o.updateMatrixWorld(true);
    const m = o.matrixWorld.elements;
    // transform the 8 corners
    let minx = 1e9, miny = 1e9, minz = 1e9, maxx = -1e9, maxy = -1e9, maxz = -1e9;
    for (let i = 0; i < 8; i++) {
      const lx = (i & 1) ? bb.max.x : bb.min.x;
      const ly = (i & 2) ? bb.max.y : bb.min.y;
      const lz = (i & 4) ? bb.max.z : bb.min.z;
      const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
      const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
      const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
      minx = Math.min(minx, wx); maxx = Math.max(maxx, wx);
      miny = Math.min(miny, wy); maxy = Math.max(maxy, wy);
      minz = Math.min(minz, wz); maxz = Math.max(maxz, wz);
    }
    const wbb = { min: { x: minx, y: miny, z: minz }, max: { x: maxx, y: maxy, z: maxz } };
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map(mm => (mm.color ? mm.color.getHexString() : '?') + (mm.map ? '+tex' : ''));
    const r = { mats, min: [minx, miny, minz].map(v => +v.toFixed(1)), max: [maxx, maxy, maxz].map(v => +v.toFixed(1)) };
    if (contains(wbb, px, py, pz)) r.HIT = true;
    else if (dist(wbb, px, py, pz) < 3.5 && maxy > 1) r.near = true;
    if (r.HIT || r.near) out.push(r);
  });
  return out.slice(0, 40);
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);
