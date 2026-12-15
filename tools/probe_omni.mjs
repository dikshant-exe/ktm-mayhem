// All-direction ray census from a point: what encloses it?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1200);
const info = await page.evaluate(() => {
  const o = { x: 44, y: 1.6, z: 69 };
  const dirs = [];
  for (let k = 0; k < 12; k++) dirs.push([Math.sin(k * Math.PI / 6), 0, Math.cos(k * Math.PI / 6)]);
  dirs.push([0, 1, 0], [0, -1, 0]);
  const out = [];
  const meshes = [];
  window.__game.scene.traverse(mm => { if (mm.isMesh) meshes.push(mm); });
  const cast = (d) => {
    let best = null;
    for (const mesh of meshes) {
      const geo = mesh.geometry, pos = geo.attributes.position;
      if (!pos) continue;
      if (!geo.boundingBox) geo.computeBoundingBox();
      mesh.updateMatrixWorld(true);
      const m = mesh.matrixWorld.elements;
      const idx = geo.index ? geo.index.array : null;
      const tri = idx ? idx.length / 3 : pos.count / 3;
      for (let t = 0; t < tri; t++) {
        let i0, i1, i2;
        if (idx) { i0 = idx[t * 3]; i1 = idx[t * 3 + 1]; i2 = idx[t * 3 + 2]; }
        else { i0 = t * 3; i1 = t * 3 + 1; i2 = t * 3 + 2; }
        const ax = m[0] * pos.getX(i0) + m[4] * pos.getY(i0) + m[8] * pos.getZ(i0) + m[12];
        const ay = m[1] * pos.getX(i0) + m[5] * pos.getY(i0) + m[9] * pos.getZ(i0) + m[13];
        const az = m[2] * pos.getX(i0) + m[6] * pos.getY(i0) + m[10] * pos.getZ(i0) + m[14];
        const bx = m[0] * pos.getX(i1) + m[4] * pos.getY(i1) + m[8] * pos.getZ(i1) + m[12];
        const by = m[1] * pos.getX(i1) + m[5] * pos.getY(i1) + m[9] * pos.getZ(i1) + m[13];
        const bz = m[2] * pos.getX(i1) + m[6] * pos.getY(i1) + m[10] * pos.getZ(i1) + m[14];
        const cx = m[0] * pos.getX(i2) + m[4] * pos.getY(i2) + m[8] * pos.getZ(i2) + m[12];
        const cy = m[1] * pos.getX(i2) + m[5] * pos.getY(i2) + m[9] * pos.getZ(i2) + m[13];
        const cz = m[2] * pos.getX(i2) + m[6] * pos.getY(i2) + m[10] * pos.getZ(i2) + m[14];
        const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
        const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
        const px_ = d[1] * e2z - d[2] * e2y, py_ = d[2] * e2x - d[0] * e2z, pz_ = d[0] * e2y - d[1] * e2x;
        const det = e1x * px_ + e1y * py_ + e1z * pz_;
        if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1 / det;
        const tx = o.x - ax, ty = o.y - ay, tz = o.z - az;
        const u = (tx * px_ + ty * py_ + tz * pz_) * inv;
        if (u < 0 || u > 1) continue;
        const qx = e1y * tz - e1z * ty, qy = e1z * tx - e1x * tz, qz = e1x * ty - e1y * tx;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const dist = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (dist > 0.05 && dist < 4 && (!best || dist < best.dist)) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          best = { dist: +dist.toFixed(2), color: mats.map(mm => mm.color ? mm.color.getHexString() : '?').join(','), map: mats.some(mm => !!mm.map), vc: mats.some(mm => !!mm.vertexColors) };
        }
      }
    }
    return best;
  };
  for (let k = 0; k < dirs.length; k++) {
    const h = cast(dirs[k]);
    if (h) out.push({ dir: k < 12 ? Math.round(k * 30) : (k === 12 ? 'UP' : 'DOWN'), ...h });
  }
  return out;
});
console.log(JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);
