// Per-model UV swatch-cell histogram: which colormap cells each mesh paints,
// so the repaint pass knows which cell is body paint vs windows vs trim.
// Cell grid: 16 x 16 on the 512px colormap (32px cells).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const dump = await page.evaluate(async () => {
  const tex = window.__game.assets.cars['sedan'].traverse && null;
  // load colormap pixels
  const img = new Image();
  img.src = 'assets/models/car/Textures/colormap.png';
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const W = cv.width, H = cv.height;
  const cellColor = (cx, cy) => {
    // average a 6x6 sample at cell centre (three.js UV v=0 at bottom; canvas y=0 at top)
    const cs = 32;
    const x0 = cx * cs + 13, y0 = (15 - cy) * cs + 13;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < y0 + 6; y++) for (let x = x0; x < x0 + 6; x++) {
      const i = (y * W + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
    }
    return '#' + [r, g, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
  };
  const out = {};
  for (const name of window.__game.assets.carNames()) {
    const t = window.__game.assets.cars[name];
    const hist = new Map(); // cell -> area (per mesh name: 'body|cell' -> area)
    t.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.uv) return;
      const uv = o.geometry.attributes.uv;
      const idx = o.geometry.index;
      const tri = idx ? idx.count / 3 : uv.count / 3;
      for (let f = 0; f < tri; f++) {
        const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
        const u = [uv.getX(a), uv.getX(b), uv.getX(c)], v = [uv.getY(a), uv.getY(b), uv.getY(c)];
        const cu = Math.min(15, Math.max(0, Math.floor(((u[0] + u[1] + u[2]) / 3) * 16)));
        const cvv = Math.min(15, Math.max(0, Math.floor(((v[0] + v[1] + v[2]) / 3) * 16)));
        const key = o.name + '|' + cu + ',' + cvv;
        hist.set(key, (hist.get(key) || 1) + 1);
      }
    });
    const rows = [...hist.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8)
      .map(([k, n]) => { const [mesh, cell] = k.split('|'); const [cx, cy] = cell.split(','); return `${mesh} cell(${cell}) ${cellColor(+cx, +cy)} area=${n}`; });
    out[name] = rows;
  }
  return out;
});
console.log(JSON.stringify(dump, null, 1));
await browser.close();
server.kill();
process.exit(0);
