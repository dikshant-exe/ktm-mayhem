// s34k: dump sedan skin paint/glass cells with colors, and the cells the
// windshield/hood/bumper faces actually sample in the clone geometry.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4262;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const cellColor = (cx, cy) => {
    const { px, width } = A._carMap;
    const cs = width / 16;
    const x0 = Math.floor(cx * cs + cs * 0.4), y0 = Math.floor(cy * cs + cs * 0.4);
    const i = (y0 * width + x0) * 4;
    return [px.data[i], px.data[i + 1], px.data[i + 2]];
  };
  const fmt = (set) => Object.entries(set).map(([k, v]) => {
    const [cx, cy] = k.split(',').map(Number);
    return `${k}(${cellColor(cx, cy).map(x => Math.round(x)).join(',')})${v}`;
  });
  const skin = A.carSkins['sedan'];
  // which cells does the raw sedan sample? (per-face centroid census w/ world height)
  const t = A.cars['sedan'];
  const faceCells = {};
  t.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.uv || (o.name && o.name.startsWith('wheel'))) return;
    o.updateMatrixWorld(true);
    const uv = o.geometry.attributes.uv;
    const pos = o.geometry.attributes.position;
    const idx = o.geometry.index;
    const tris = idx ? idx.count / 3 : uv.count / 3;
    for (let f = 0; f < tris; f++) {
      const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
      const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
      const v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
      const key = Math.min(15, Math.max(0, Math.floor(u * 16))) + ',' + Math.min(15, Math.max(0, Math.floor(v * 16)));
      // world y of the face (rough, via local + matrix)
      const wy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3 * o.scale.y + o.position.y;
      const e = faceCells[key] || (faceCells[key] = { n: 0, ymin: 1e9, ymax: -1e9 });
      e.n++;
      e.ymin = Math.min(e.ymin, wy); e.ymax = Math.max(e.ymax, wy);
    }
  });
  return { paint: fmt(skin.paint), glass: fmt(skin.glass), faceCells: Object.entries(faceCells).map(([k, v]) => `${k} n=${v.n} y=[${v.ymin.toFixed(2)},${v.ymax.toFixed(2)}]`) };
});
console.log('PAINT:', out.paint.join(' '));
console.log('GLASS:', out.glass.join(' '));
console.log('FACECELLS:', out.faceCells.join(' '));
await browser.close(); server.kill(); process.exit(0);
