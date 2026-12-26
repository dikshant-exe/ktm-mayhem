// s67 probe: per Kenney car template, find amber lamp cells (small-area
// amber swatches) and count faces whose UVs pin inside them — the flat
// mustard stickers on the police/micro noses.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4469;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForFunction(() => Object.keys(window.__game.assets.cars).length > 5, null, { timeout: 120000 });
await page.waitForFunction(() => !!window.__game.assets._carMap, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const srcTex = A._carMap.tex;
  const img = srcTex.image;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const cs = cv.width / 16;
  const cellRGB = (cx, cy) => {
    let r = 0, g = 0, b = 0, n = 0;
    const x0 = Math.floor(cx * cs + cs * 0.4), y0 = Math.floor(cy * cs + cs * 0.4);
    const span = Math.floor(cs * 0.2);
    for (let y = y0; y < y0 + span; y++) for (let x = x0; x < x0 + span; x++) {
      const i = (y * cv.width + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
    }
    return [r / n, g / n, b / n];
  };
  const res = {};
  for (const [name, t] of Object.entries(A.cars)) {
    const hist = A._carCellHist(t);
    const entries = Object.entries(hist);
    if (!entries.length) continue;
    const maxArea = Math.max(...entries.map(([, e]) => e.area));
    // amber small-area cells (same gate as the paint exclusion)
    const lampCells = [];
    for (const [k, e] of entries) {
      if (e.area >= maxArea * 0.15) continue;
      const [cx, cy] = k.split(',').map(Number);
      const [r, g, b] = cellRGB(cx, cy);
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sat = mx === 0 ? 0 : (mx - mn) / mx;
      let h; const d = mx - mn;
      if (d === 0) h = -1; else if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      const hue = ((h * 60) + 360) % 360;
      if (sat > 0.45 && lum > 0.5 && hue > 30 && hue < 75) lampCells.push(k);
    }
    // faces pinned inside those cells (all 3 uv verts within one lamp cell)
    let faces = 0, degenerate = 0, cellsSeen = {};
    t.updateMatrixWorld(true);
    t.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.uv) return;
      const uv = o.geometry.attributes.uv, idx = o.geometry.index;
      const tris = idx ? idx.count / 3 : uv.count / 3;
      for (let f = 0; f < tris; f++) {
        const vs = [0, 1, 2].map(c => { const vi = idx ? idx.getX(f * 3 + c) : f * 3 + c; return [uv.getX(vi), uv.getY(vi)]; });
        const cx = Math.floor((vs[0][0] + vs[1][0] + vs[2][0]) / 3 * 16);
        const cy = Math.floor((vs[0][1] + vs[1][1] + vs[2][1]) / 3 * 16);
        const k = cx + ',' + cy;
        if (!lampCells.includes(k)) continue;
        faces++; cellsSeen[k] = (cellsSeen[k] || 0) + 1;
        const du = Math.max(...vs.map(v => v[0])) - Math.min(...vs.map(v => v[0]));
        const dv = Math.max(...vs.map(v => v[1])) - Math.min(...vs.map(v => v[1]));
        if (du < 0.02 && dv < 0.02) degenerate++;
      }
    });
    if (lampCells.length || faces) res[name] = { lampCells, faces, degenerate, cellsSeen };
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
