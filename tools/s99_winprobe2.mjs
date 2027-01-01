// s99 probe 2: find BIG bright blobs in the night frame, raycast each blob
// centre, and report hit.uv + texture repeats -> exact canvas pixel the glow
// came from. Ground truth for the "slab bigger than window" suspicion.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4502;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4502/?time=0.93', { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(-72, 1.6, -110);
  cam.lookAt(-85, 1.6, -140);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
  const w = 1280, h = 720;
  const ctx = document.createElement('canvas');
  ctx.width = w; ctx.height = h;
  ctx.getContext('2d').drawImage(g.renderer.domElement, 0, 0);
  const data = ctx.getContext('2d').getImageData(0, 0, w, h).data;
  const bright = (x, y) => { const i = (y * w + x) * 4; return data[i] > 180 && data[i + 1] > 160 && data[i] + data[i + 1] + data[i + 2] > 560; };
  // coarse blob scan: mark bright 16px cells, then greedily group
  const cells = [];
  for (let cy = 0; cy < h / 16; cy++) for (let cx = 0; cx < w / 16; cx++) {
    if (bright(cx * 16 + 8, cy * 16 + 8)) cells.push([cx, cy]);
  }
  const groups = [];
  for (const [cx, cy] of cells) {
    let g0 = null;
    for (const gr of groups) {
      if (gr.cells.some(([ax, ay]) => Math.abs(ax - cx) <= 1 && Math.abs(ay - cy) <= 1)) { g0 = gr; break; }
    }
    if (g0) { g0.cells.push([cx, cy]); }
    else groups.push({ cells: [[cx, cy]] });
  }
  const rc = new g.THREE.Raycaster();
  const report = [];
  for (const gr of groups) {
    const xs = gr.cells.map(c => c[0]), ys = gr.cells.map(c => c[1]);
    const x0 = Math.min(...xs) * 16, x1 = (Math.max(...xs) + 1) * 16;
    const y0 = Math.min(...ys) * 16, y1 = (Math.max(...ys) + 1) * 16;
    const bw = x1 - x0, bh = y1 - y0;
    if (bw < 120 || bh < 90) continue; // only BIG blobs
    const px = (x0 + x1) / 2, py = (y0 + y1) / 2;
    const ndc = new g.THREE.Vector2((px / w) * 2 - 1, -(py / h) * 2 + 1);
    rc.setFromCamera(ndc, cam);
    const list = rc.intersectObjects(g.scene.children, true);
    const hit = list.find(h2 => h2.object.isMesh);
    if (!hit) { report.push({ blob: [x0, y0, bw, bh], hit: 'none' }); continue; }
    const m = Array.isArray(hit.object.material) ? hit.object.material[0] : hit.object.material;
    const uv = hit.uv;
    const rx = m.map ? m.map.repeat.x : 0, ry = m.map ? m.map.repeat.y : 0;
    const cwx = uv ? Math.round(((uv.x * rx) % 1) * (m.map.image?.width || 0)) : null;
    const cwy = uv ? Math.round(((1 - uv.y) * ry % 1) * (m.map.image?.height || 0)) : null;
    report.push({
      blob: [x0, y0, bw, bh],
      dist: +hit.distance.toFixed(1),
      mat: { emit: !!m.emissiveMap, rep: [rx, ry], intensity: m.emissiveIntensity, inBM: g.city.buildingMats.includes(m) },
      uv: uv ? [+uv.x.toFixed(2), +uv.y.toFixed(2)] : null,
      canvasPx: uv ? [cwx, cwy] : null,
    });
  }
  return report;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
