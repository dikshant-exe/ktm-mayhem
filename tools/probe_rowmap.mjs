// Ray bundle straight into the south facade of block (4,5): map x -> first hit.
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
const rows = await page.evaluate(() => {
  const meshes = [];
  window.__game.scene.traverse(mm => { if (mm.isMesh) meshes.push(mm); });
  const cast = (o, d) => {
    let best = null;
    for (const mesh of meshes) {
      const geo = mesh.geometry, pos = geo.attributes.position;
      if (!pos) continue;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox;
      mesh.updateMatrixWorld(true);
      const m = mesh.matrixWorld.elements;
      // world AABB reject along ray
      let minx = 1e9, miny = 1e9, minz = 1e9, maxx = -1e9, maxy = -1e9, maxz = -1e9;
      for (let i = 0; i < 8; i++) {
        const lx = (i & 1) ? bb.max.x : bb.min.x, ly = (i & 2) ? bb.max.y : bb.min.y, lz = (i & 4) ? bb.max.z : bb.min.z;
        const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
        const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
        const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
        minx = Math.min(minx, wx); maxx = Math.max(maxx, wx);
        miny = Math.min(miny, wy); maxy = Math.max(maxy, wy);
        minz = Math.min(minz, wz); maxz = Math.max(maxz, wz);
      }
      let tmin = -1e9, tmax = 30;
      let ok = true;
      for (const [lo, hi, ro, rd] of [[minx, maxx, o.x, d.x], [miny, maxy, o.y, d.y], [minz, maxz, o.z, d.z]]) {
        if (Math.abs(rd) < 1e-9) { if (ro < lo || ro > hi) { ok = false; break; } continue; }
        const t0 = (lo - ro) / rd, t1 = (hi - ro) / rd;
        tmin = Math.max(tmin, Math.min(t0, t1)); tmax = Math.min(tmax, Math.max(t0, t1));
      }
      if (!ok || tmin > tmax || tmax < 0) continue;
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
        if (dist > 0.05 && dist < 30 && (!best || dist < best.dist)) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          best = { dist: +dist.toFixed(2), color: mats.map(mm => mm.color ? mm.color.getHexString() : '?').join(','), map: mats.some(mm => !!mm.map), em: mats.some(mm => mm.emissive && mm.emissive.getHexString() !== '000000') };
        }
      }
    }
    return best;
  };
  const out = [];
  for (let x = 8; x <= 38; x += 0.5) {
    const h = cast({ x, y: 1.5, z: 50 }, [0, 0, 1]);
    out.push([x, h ? `${h.dist}@${h.color}${h.map ? 'T' : ''}${h.em ? 'E' : ''}` : '-']);
  }
  return out;
});
for (const [x, h] of rows) console.log(x, h);
await browser.close(); server.kill(); process.exit(0);
