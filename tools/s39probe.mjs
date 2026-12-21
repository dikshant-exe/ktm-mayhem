import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4303;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const A = window.__game.assets, T = window.THREE;
  const t = A.cars.ambulance;
  t.updateMatrixWorld(true);
  // find body-mesh tris in the upper box region (y 1.9-2.3, z -0.3..-1.3)
  const rows = [];
  const tex = A._paintedCarTex('ambulance', 0xe8e6e0);
  const pc = document.createElement('canvas');
  pc.width = 256; pc.height = 256;
  const pctx = pc.getContext('2d');
  pctx.drawImage(tex.image, 0, 0);
  const pd = pctx.getImageData(0, 0, 256, 256).data;
  t.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.uv || !o.geometry.attributes.position) return;
    if (o.name && o.name.startsWith('wheel-')) return;
    const uvA = o.geometry.attributes.uv, posA = o.geometry.attributes.position, idx = o.geometry.index;
    const tris = idx ? idx.count / 3 : uvA.count / 3;
    for (let f = 0; f < tris; f++) {
      const a = idx.getX(f*3), b = idx.getX(f*3+1), c = idx.getX(f*3+2);
      const p = [a, b, c].map(i => new T.Vector3().fromBufferAttribute(posA, i).applyMatrix4(o.matrixWorld));
      const cy = (p[0].y + p[1].y + p[2].y) / 3, cz = (p[0].z + p[1].z + p[2].z) / 3, cx = (p[0].x + p[1].x + p[2].x) / 3;
      if (cy < 1.9 || cy > 2.35 || cz > -0.2 || cz < -1.4) continue;
      const us = [uvA.getX(a), uvA.getX(b), uvA.getX(c)], vs = [uvA.getY(a), uvA.getY(b), uvA.getY(c)];
      const glass = o.geometry.attributes.glass ? o.geometry.attributes.glass.getX(a) : -1;
      const cols = us.map((u, i) => {
        const px = Math.min(255, Math.max(0, Math.floor(u * 256)));
        const py = Math.min(255, Math.max(0, Math.floor(vs[i] * 256)));
        const j = (py * 256 + px) * 4;
        return pd[j] + ',' + pd[j+1] + ',' + pd[j+2];
      });
      rows.push({ mesh: o.name || '(anon)', cx: +cx.toFixed(2), cz: +cz.toFixed(2), cy: +cy.toFixed(2),
        u: us.map(v=>+v.toFixed(3)), v: vs.map(v=>+v.toFixed(3)), glass, cols });
    }
  });
  return rows.slice(0, 14);
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
