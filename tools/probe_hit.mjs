// Full triangle raycast from the live camera through pixels inside the black
// diamond: what is the nearest surface there? (Reuses the probe_omni tri-cast.)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 55, y: 0, z: 55 }, 0.78));
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const info = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera, q = cam.quaternion;
  const rot = (v) => {
    const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]);
    return [
      v[0] + q.w * tx + (q.y * tz - q.z * ty),
      v[1] + q.w * ty + (q.z * tx - q.x * tz),
      v[2] + q.w * tz + (q.x * ty - q.y * tx)];
  };
  const fovT = Math.tan(cam.fov * Math.PI / 360);
  const meshes = [];
  g.scene.traverse(m => { if (m.isMesh && m.geometry?.attributes?.position) meshes.push(m); });
  for (const m of meshes) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.updateMatrixWorld(true); }
  const cast = (dir) => {
    const hits = [];
    const o = [cam.position.x, cam.position.y, cam.position.z];
    for (const mesh of meshes) {
      const geo = mesh.geometry, pos = geo.attributes.position;
      const b = geo.boundingBox;
      // cheap bbox reject in world space
      const e = mesh.matrixWorld.elements;
      const cs = [[b.min.x, b.min.y, b.min.z], [b.max.x, b.min.y, b.min.z], [b.min.x, b.max.y, b.min.z], [b.min.x, b.min.y, b.max.z],
                  [b.max.x, b.max.y, b.min.z], [b.max.x, b.min.y, b.max.z], [b.min.x, b.max.y, b.max.z], [b.max.x, b.max.y, b.max.z]];
      let tmin = Infinity, tmax = -Infinity;
      for (const c of cs) {
        const wx = e[0]*c[0]+e[4]*c[1]+e[8]*c[2]+e[12], wy = e[1]*c[0]+e[5]*c[1]+e[9]*c[2]+e[13], wz = e[2]*c[0]+e[6]*c[1]+e[10]*c[2]+e[14];
        const sx = wx - o[0], sy = wy - o[1], sz = wz - o[2];
        const dx = sx*dir[0]+sy*dir[1]+sz*dir[2], dy = Math.hypot(sy, sx, sz)*0; // not exact slab test; fallback below
        tmin = Math.min(tmin, dx); tmax = Math.max(tmax, dx);
      }
      if (tmax < 0 || tmin > 400) continue; // loose prefilter only; tri-cast is authoritative
      const idx = geo.index ? geo.index.array : null;
      const tri = idx ? idx.length / 3 : pos.count / 3;
      for (let t = 0; t < tri; t++) {
        let i0, i1, i2;
        if (idx) { i0 = idx[t*3]; i1 = idx[t*3+1]; i2 = idx[t*3+2]; } else { i0 = t*3; i1 = t*3+1; i2 = t*3+2; }
        const P = (i) => [
          e[0]*pos.getX(i)+e[4]*pos.getY(i)+e[8]*pos.getZ(i)+e[12],
          e[1]*pos.getX(i)+e[5]*pos.getY(i)+e[9]*pos.getZ(i)+e[13],
          e[2]*pos.getX(i)+e[6]*pos.getY(i)+e[10]*pos.getZ(i)+e[14]];
        const ax_ = P(i0), bx_ = P(i1), cx_ = P(i2);
        const e1 = [bx_[0]-ax_[0], bx_[1]-ax_[1], bx_[2]-ax_[2]];
        const e2 = [cx_[0]-ax_[0], cx_[1]-ax_[1], cx_[2]-ax_[2]];
        const pv = [dir[1]*e2[2]-dir[2]*e2[1], dir[2]*e2[0]-dir[0]*e2[2], dir[0]*e2[1]-dir[1]*e2[0]];
        const det = e1[0]*pv[0]+e1[1]*pv[1]+e1[2]*pv[2];
        if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1/det;
        const tv = [o[0]-ax_[0], o[1]-ax_[1], o[2]-ax_[2]];
        const u = (tv[0]*pv[0]+tv[1]*pv[1]+tv[2]*pv[2]) * inv;
        if (u < 0 || u > 1) continue;
        const wv = [tv[1]*e1[2]-tv[2]*e1[1], tv[2]*e1[0]-tv[0]*e1[2], tv[0]*e1[1]-tv[1]*e1[0]];
        const v = (dir[0]*wv[0]+dir[1]*wv[1]+dir[2]*wv[2]) * inv;
        if (v < 0 || u+v > 1) continue;
        const dist = (e2[0]*wv[0]+e2[1]*wv[1]+e2[2]*wv[2]) * inv;
        if (dist > 1 && dist < 400) hits.push({ d: dist, mat: mesh.material?.type, col: mesh.material?.color?.getHexString?.(), tex: !!mesh.material?.map, op: mesh.material?.opacity, name: mesh.name || mesh.parent?.name || '?' });
      }
    }
    hits.sort((a, b) => a.d - b.d);
    return hits.slice(0, 4);
  };
  const px = [[430, 380], [500, 430], [575, 285], [640, 350], [350, 460], [640, 560]];
  return px.map(([sx, sy]) => {
    const nx = (sx/1280)*2-1, ny = -(sy/720)*2+1;
    const dir = rot([nx*fovT*cam.aspect, ny*fovT, -1]);
    const L = Math.hypot(...dir);
    return { px: [sx, sy], hits: cast(dir.map(d => d/L)) };
  });
});
console.log(JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);
