// Project every opaque plane-ish mesh onto the screen; report those landing
// in the upper-left quadrant where the mystery squares appear.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6);
});
await page.waitForTimeout(900);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera;
  const v = new (cam.position.constructor)();
  const res = [];
  g.scene.updateMatrixWorld(true);
  g.scene.traverseVisible(o => {
    if (o.isInstancedMesh || o.isSkinnedMesh) return;
    if (!o.isMesh && !o.isSprite) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.transparent) return;
    if (m.map) return; // textured things render as textured, skip
    let dims;
    if (o.isSprite) { dims = [o.scale.x, o.scale.y, 0.1]; }
    else {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      const size = new (v.constructor)();
      b.getSize(size);
      size.multiply(o.getWorldScale(new (v.constructor)()));
      const sx = Math.abs(size.x), sy = Math.abs(size.y), sz = Math.abs(size.z);
      dims = [sx, sy, sz].sort((a, b2) => b2 - a);
    }
    if (dims[0] < 1.2 || dims[0] > 8 || dims[1] < 1.2 || dims[1] > 8) return;
    o.getWorldPosition(v);
    v.project(cam);
    if (v.z > 1 || v.x < -1 || v.x > 1 || v.y < -1 || v.y > 1) return;
    res.push({
      screen: [Math.round((v.x * 0.5 + 0.5) * 1280), Math.round((-v.y * 0.5 + 0.5) * 720)],
      world: [o.position.x.toFixed(0), o.position.y.toFixed(1), o.position.z.toFixed(0)],
      dims: dims.map(d => d.toFixed(1)).join(','),
      mat: m.type, color: m.color ? m.color.getHexString() : '-',
    });
  });
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
