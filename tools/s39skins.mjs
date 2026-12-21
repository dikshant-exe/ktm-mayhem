// which ambulance meshes get glass-tagged (s34) + trim census cells
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4299;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const A = window.__game.assets, T = window.THREE;
  const t = A.cars.ambulance;
  const s = A.carSkins.ambulance;
  const cv = A._carMap;
  // replicate the s34 tagging per mesh
  const res = [];
  t.updateMatrixWorld(true);
  t.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.uv) return;
    const uvA = o.geometry.attributes.uv, posA = o.geometry.attributes.position, idx = o.geometry.index;
    const tris = idx ? idx.count / 3 : uvA.count / 3;
    let tags = 0, bigs = 0;
    for (let f = 0; f < tris; f++) {
      const a = idx.getX(f*3), b = idx.getX(f*3+1), c = idx.getX(f*3+2);
      const us = [uvA.getX(a), uvA.getX(b), uvA.getX(c)], vs = [uvA.getY(a), uvA.getY(b), uvA.getY(c)];
      const du = Math.max(...us) - Math.min(...us);
      if (du > 0.03) continue;
      const p = [a, b, c].map(i => new T.Vector3().fromBufferAttribute(posA, i).applyMatrix4(o.matrixWorld));
      const area = new T.Vector3().subVectors(p[1], p[0]).cross(new T.Vector3().subVectors(p[2], p[0])).length() * 0.5;
      if (area < 0.045) continue;
      bigs++;
      const uMid = us.reduce((x, y) => x + y, 0) / 3;
      const v0 = Math.min(...vs), v1 = Math.max(...vs);
      let pale = 0, N = 8;
      for (let i = 0; i < N; i++) {
        const vv = v0 + (v1 - v0) * i / (N - 1);
        const x = Math.min(cv.canvas.width - 1, Math.max(0, Math.floor(uMid * cv.canvas.width)));
        const y = Math.min(cv.canvas.height - 1, Math.max(0, Math.floor(vv * cv.canvas.height)));
        const ii = (y * cv.canvas.width + x) * 4;
        const r = cv.px.data[ii], g = cv.px.data[ii+1], b = cv.px.data[ii+2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (lum > 0.55 && sat < 0.4) pale++;
      }
      if (pale >= N * 0.6) tags++;
    }
    if (bigs) res.push({ mesh: o.name, bigLines: bigs, glassTagged: tags });
  });
  return { res, trim: s.trim, paint: s.paint.filter(k => k.startsWith('13,')) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
