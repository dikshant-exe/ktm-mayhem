// s49 canvasdump: dump the plaza texture's source canvas to a PNG on disk
// and report per-block luminance so we can see what the canvas ACTUALLY
// contains now (bricks at 64px? dither? something repainted it?).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 4322;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
const out = await page.evaluate(() => {
  const g = window.__game;
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
  const ray = new g.THREE.Raycaster();
  ray.set(new g.THREE.Vector3(-55, 50, -55), new g.THREE.Vector3(0, -1, 0));
  const h = ray.intersectObjects(list, false)[0];
  const t = h.object.material.map;
  const img = t.image;
  const w = img.width, hgt = img.height;
  // luminance profile: average lum per row-band of 8px and per col-band of 16px
  const ctx = img.getContext('2d');
  const d = ctx.getImageData(0, 0, w, hgt).data;
  const lum = (x, y) => { const i = (y * w + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
  const colProfile = [];
  for (let x = 0; x < w; x += 16) {
    let s = 0, n = 0;
    for (let y = 0; y < hgt; y += 4) { s += lum(x + 4, y); n++; }
    colProfile.push(Math.round(s / n));
  }
  const rowProfile = [];
  for (let y = 0; y < hgt; y += 8) {
    let s = 0, n = 0;
    for (let x = 0; x < w; x += 4) { s += lum(x, y + 4); n++; }
    rowProfile.push(Math.round(s / n));
  }
  const url = img.toDataURL('image/png');
  return { w, h: hgt, isCanvas: img.tagName === 'CANVAS', colProfile, rowProfile, url };
});
fs.writeFileSync('/tmp/plaza_canvas.png', Buffer.from(out.url.split(',')[1], 'base64'));
console.log('size', out.w, out.h, 'canvas:', out.isCanvas);
console.log('colProfile(16px):', out.colProfile.join(','));
console.log('rowProfile(8px):', out.rowProfile.join(','));
await browser.close();
server.kill();
