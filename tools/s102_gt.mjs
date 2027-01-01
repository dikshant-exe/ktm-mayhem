// s102q: project known world points to screen; raycast to say WHAT is there;
// read the rendered pixel from the base aerial. Ground truth per surface.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const PORT = 4552;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 120)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const pts = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 520, 170);
  cam.lookAt(200, 0, 200);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  const V = new g.THREE.Vector3();
  const rows = [];
  const worldPts = [
    ['roadXing', 0, 0, 0.03],
    ['footpath', 5.5, 23, 0.25],
    ['blockInt', 115, 115, 0.3],
    ['blockInt2', 115, 69, 0.3],
    ['roofLow', 23 + 6, 23 + 6, 4.5],
    ['plaza', 23, 23, 0.1],
    ['margin', 262, 115, 0.05],
  ];
  for (const [name, x, z, y] of worldPts) {
    V.set(x, y, z).project(cam);
    const sx = Math.round((V.x * 0.5 + 0.5) * 1280), sy = Math.round((-V.y * 0.5 + 0.5) * 720);
    const ndc = new g.THREE.Vector2(V.x, V.y);
    rc.setFromCamera(ndc, cam);
    const hits = rc.intersectObjects(g.scene.children, true)
      .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05);
    const h = hits[0];
    const m = h?.object.material;
    const hex = m && m.color ? m.color.getHexString() : 'shader';
    rows.push({ name, px: [sx, sy], hit: `${h?.object.userData.cityStatic ? 'city' : h?.object.isInstancedMesh ? 'inst' : 'dyn'} ${hex} y=${h?.point.y.toFixed(2)} @(${h?.point.x.toFixed(0)},${h?.point.z.toFixed(0)})` });
  }
  return rows;
});
const png = PNG.sync.read(readFileSync('shots/s102own_base.png'));
for (const r of pts) {
  const [sx, sy] = r.px;
  const i = (sy * png.width + sx) * 4;
  const col = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  console.log(`${r.name.padEnd(9)} px(${sx},${sy}) rendered=(${col})  <- ${r.hit}`);
}
await browser.close(); server.kill(); process.exit(0);
