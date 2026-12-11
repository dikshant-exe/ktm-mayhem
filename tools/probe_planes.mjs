// Find opaque flat-colored planes near the Thamel district that could be the giant squares.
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
const out = await page.evaluate(() => {
  const res = [];
  window.__game.scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.type !== 'MeshBasicMaterial' || m.map || m.transparent) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y;
    const p = o.position;
    if (Math.max(sx, sy) < 1.2) return;
    res.push({ pos: [p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1)], size: [sx.toFixed(1), sy.toFixed(1)], color: m.color.getHexString(), rotY: +o.rotation.y.toFixed(2), geo: o.geometry.type });
  });
  return res.slice(0, 30);
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
