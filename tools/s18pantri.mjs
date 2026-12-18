// Per-triangle: screen pos + all 3 vertex UVs, for triangles in the pane region.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4219', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4219/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const built = A.cloneCar('sedan', 4.4, 0xcc4433);
  const g = built.scene;
  g.position.set(0, 0, 0); g.rotation.y = 0.5;
  g.updateMatrixWorld(true);
  const PC = window.__game.camera.constructor, V3 = window.__game.player.pos.constructor;
  const cam = new PC(50, 16 / 9, 0.3, 500);
  cam.position.set(0, 1.7, 8); cam.lookAt(0, 1.0, 0); cam.updateMatrixWorld(true);
  const rows = [];
  g.traverse((o) => {
    if (!o.isMesh || (o.name && o.name.startsWith('wheel'))) return;
    const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv;
    const idx = geo.index;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    const v = new V3();
    for (let f = 0; f < tris; f++) {
      const i0 = idx ? idx.getX(f * 3) : f * 3, i1 = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, i2 = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
      let cx = 0, cy = 0, cz = 0;
      for (const i of [i0, i1, i2]) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); cx += v.x; cy += v.y; cz += v.z; }
      v.set(cx / 3, cy / 3, cz / 3).project(cam);
      if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * 1280, sy = (1 - (v.y * 0.5 + 0.5)) * 720;
      if (sx > 730 && sx < 980 && sy > 300 && sy < 450) {
        const uvs = [i0, i1, i2].map(i => [uv.getX(i).toFixed(3), uv.getY(i).toFixed(3)].join(','));
        rows.push({ s: [sx | 0, sy | 0], uvs });
      }
    }
  });
  return rows.slice(0, 14);
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
