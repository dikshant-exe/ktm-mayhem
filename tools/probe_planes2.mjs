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
    if (!m || m.transparent) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y;
    if (sx < 1.4 || sx > 5 || sy < 1.4 || sy > 5) return;
    const p = o.position;
    if (p.y < 3.2 || Math.abs(p.x) > 60 || Math.abs(p.z) > 60) return;
    res.push({
      pos: [p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1)], size: [sx.toFixed(1), sy.toFixed(1)],
      mat: m.type, color: m.color ? m.color.getHexString() : '-', map: !!m.map, name: o.name || o.geometry.name || '',
    });
  });
  return res.slice(0, 25);
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);
