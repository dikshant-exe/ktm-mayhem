// Dump merged-mesh/material info for the Thamel block at x -46..0, z 0..46.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(2000);
const info = await page.evaluate(() => {
  const scene = window.__game.scene;
  const near = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const p = o.position;
    if (o.geometry?.boundingBox === null) o.geometry.computeBoundingBox();
    const bb = o.geometry?.boundingBox;
    // geometry baked in world coords for merged meshes; use bb center
    const cx = bb ? (bb.min.x + bb.max.x) / 2 + p.x : p.x;
    const cz = bb ? (bb.min.z + bb.max.z) / 2 + p.z : p.z;
    if (cx > -46 && cx < 0 && cz > 0 && cz < 46) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      near.push({
        pos: [cx.toFixed(1), p.y.toFixed(1), cz.toFixed(1)],
        bbSize: bb ? [ (bb.max.x-bb.min.x).toFixed(1), (bb.max.y-bb.min.y).toFixed(1), (bb.max.z-bb.min.z).toFixed(1) ] : null,
        mats: mats.map(m => ({ type: m.type, color: m.color?.getHexString(), map: m.map ? (m.map.image ? `${m.map.image.width}x${m.map.image.height}` : 'pending') : null, vc: !!m.vertexColors })),
        tris: o.geometry.index ? o.geometry.index.count/3 : o.geometry.attributes.position.count/3,
      });
    }
  });
  return near.slice(0, 40);
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);
