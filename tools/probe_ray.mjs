// Manual raycast from the on-foot camera: what surface swallows the view?
// Usage: node tools/probe_ray.mjs x z heading   (headings: 0=+Z, PI/2=+X)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const [x = 44, z = 69, h = Math.PI / 2] = process.argv.slice(2).map(Number);
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1200);
const info = await page.evaluate(([px, pz, ph]) => {
  // Ray from eye height toward facing dir (matches the on-foot camera)
  const o = { x: px, y: 1.6, z: pz };
  const d = { x: Math.sin(ph), y: 0, z: Math.cos(ph) };
  const hits = [];
  const meshes = [];
  window.__game.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    if (!pos) continue;
    // cheap AABB reject
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    mesh.updateMatrixWorld(true);
    const m = mesh.matrixWorld.elements;
    // transform bb corners to world, reject if segment misses its AABB slab along ray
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
    const slab = (lo, hi, ro, rd) => {
      const t0 = (lo - ro) / rd, t1 = (hi - ro) / rd;
      return [Math.min(t0, t1), Math.max(t0, t1)];
    };
    // reject if AABB is entirely behind or the segment misses
    const ts = [];
    let tmin = -1e9, tmax = 60;
    for (const [lo, hi, ro, rd] of [[minx, maxx, o.x, d.x], [miny, maxy, o.y, d.y], [minz, maxz, o.z, d.z]]) {
      if (Math.abs(rd) < 1e-9) { if (ro < lo || ro > hi) { tmin = 1e9; break; } continue; }
      const [a, b] = slab(lo, hi, ro, rd);
      tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
    }
    if (tmin > tmax || tmax < 0) continue;
    // triangle intersection (Möller–Trumbore, world space)
    const idx = geo.index ? geo.index.array : null;
    const tri = idx ? idx.length / 3 : pos.count / 3;
    let best = null;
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
      const px_ = d.y * e2z - d.z * e2y, py_ = d.z * e2x - d.x * e2z, pz_ = d.x * e2y - d.y * e2x;
      const det = e1x * px_ + e1y * py_ + e1z * pz_;
      if (det > -1e-9 && det < 1e-9) continue;
      const inv = 1 / det;
      const tx = o.x - ax, ty = o.y - ay, tz = o.z - az;
      const u = (tx * px_ + ty * py_ + tz * pz_) * inv;
      if (u < 0 || u > 1) continue;
      const qx = e1y * tz - e1z * ty, qy = e1z * tx - e1x * tz, qz = e1x * ty - e1y * tx;
      const v = (d.x * qx + d.y * qy + d.z * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const dist = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (dist > 0.05 && dist < 60 && (!best || dist < best.dist)) {
        best = { dist };
      }
    }
    if (best) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      hits.push({
        dist: +best.dist.toFixed(2),
        color: mats.map(mm => mm.color ? mm.color.getHexString() : '?').join(','),
        hasMap: mats.some(mm => !!mm.map),
        vcolors: mats.some(mm => !!mm.vertexColors),
        emissive: mats.some(mm => mm.emissiveIntensity !== undefined && mm.emissiveIntensity > 0),
        opacity: mats[0].opacity,
      });
    }
  }
  hits.sort((a, b) => a.dist - b.dist);
  return hits.slice(0, 8);
}, [x, z, h]);
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);
