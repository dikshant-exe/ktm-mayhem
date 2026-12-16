// Reproduce the j1 street-level black diamond over the plaza (player 55,55,
// noon), unproject pixels inside the dark region to ground points, then list
// scene meshes whose world bbox sits over those points near ground level.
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
await page.waitForTimeout(2500); // live loop settles the chase camera
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const info = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera;
  const q = cam.quaternion;
  const rot = (v) => {
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    // t = 2 * q_vec x v
    const tx = 2 * (qy * v[2] - qz * v[1]);
    const ty = 2 * (qz * v[0] - qx * v[2]);
    const tz = 2 * (qx * v[1] - qy * v[0]);
    return [
      v[0] + qw * tx + (qy * tz - qz * ty),
      v[1] + qw * ty + (qz * tx - qx * tz),
      v[2] + qw * tz + (qx * ty - qy * tx),
    ];
  };
  const fovT = Math.tan((cam.fov * Math.PI / 180) / 2);
  const px = [[430, 380], [500, 430], [560, 300], [640, 360], [350, 460]];
  const groundPts = [];
  for (const [sx, sy] of px) {
    const nx = (sx / 1280) * 2 - 1;
    const ny = -(sy / 720) * 2 + 1;
    const d = rot([nx * fovT * cam.aspect, ny * fovT, -1]);
    // intersect with y = 0.07 (plaza slab top)
    const t = (0.07 - cam.position.y) / d[1];
    groundPts.push({ px: [sx, sy], g: [cam.position.x + d[0] * t, cam.position.z + d[2] * t] });
  }
  // meshes whose world bbox covers any ground point near ground level
  const covered = [];
  const targets = groundPts.map(p => p.g);
  g.scene.traverse(m => {
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    m.updateMatrixWorld(true);
    const b = m.geometry.boundingBox;
    for (const [gx, gz] of targets) {
      // conservative: world bbox via corners
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, maxY = -1e9, min = [b.min.x, b.min.y, b.min.z], max = [b.max.x, b.max.y, b.max.z];
      for (const cx of [min[0], max[0]]) for (const cy of [min[1], max[1]]) for (const cz of [min[2], max[2]]) {
        const e = m.matrixWorld.elements;
        const wx = e[0] * cx + e[4] * cy + e[8] * cz + e[12];
        const wy = e[1] * cx + e[5] * cy + e[9] * cz + e[13];
        const wz = e[2] * cx + e[6] * cy + e[10] * cz + e[14];
        minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
        minZ = Math.min(minZ, wz); maxZ = Math.max(maxZ, wz);
        maxY = Math.max(maxY, wy);
      }
      if (gx >= minX && gx <= maxX && gz >= minZ && gz <= maxZ && maxY < 3 && maxY > 0.05) {
        covered.push({
          mat: m.material?.type, color: m.material?.color?.getHexString?.(),
          map: m.material?.map ? 'textured' : 'flat', name: m.name || m.parent?.name || '?',
          bbox: [+minX.toFixed(1), +minZ.toFixed(1), +maxX.toFixed(1), +maxZ.toFixed(1), +maxY.toFixed(2)],
        });
        return;
      }
    }
  });
  return { camPos: cam.position.toArray().map(v => +v.toFixed(1)), groundPts, covered: covered.slice(0, 30) };
});
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: 'shots/diamond2_live.png' });
await browser.close(); server.kill(); process.exit(0);
