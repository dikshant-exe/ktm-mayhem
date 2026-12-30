// s91: identify the pale road blobs in the east pose — screenshot, locate
// pale road pixels, raycast back through those exact NDC coords.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
  window.__fogDefault = { near: g.scene.fog.near, far: g.scene.fog.far };
});
await page.evaluate(() => window.__pumpHidden(30));

// EAST pose: (-44, 44, heading 90deg), day 10.5, dry
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: -44, y: 0, z: 44 }, Math.PI / 2);
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__pump(2);
});
await page.screenshot({ path: 'shots/s91_east_probe.png', timeout: 45000 });

// locate pale road pixels
const png = PNG.sync.read(readFileSync('shots/s91_east_probe.png'));
const pts = [];
for (let y = 380; y < 520 && pts.length < 6; y += 2) {
  for (let x = 660; x < 1160; x += 2) {
    const i = (png.width * y + x) << 2;
    const l = (png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11);
    // local background: sample 30px left
    const j = (png.width * y + Math.max(0, x - 40)) << 2;
    const lb = (png.data[j] * 0.3 + png.data[j + 1] * 0.59 + png.data[j + 2] * 0.11);
    if (l - lb > 28) { pts.push([x, y, l | 0, lb | 0]); x += 60; y += 10; break; }
  }
}
console.log('PALE PIXELS:', JSON.stringify(pts));

const idents = await page.evaluate((pixels) => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster(); ray.far = 90;
  return pixels.map(([px, py]) => {
    const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
    ray.setFromCamera(ndc, g.camera);
    const all = ray.intersectObjects(g.scene.children, true).filter(x => x.object.isMesh);
    if (!all.length) return { px, py, miss: true };
    const h = all[0];
    const m = h.object.material;
    let texel = null;
    if (m.map && m.map.image && m.map.image.width && h.uv) {
      const img = m.map.image;
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const cc = cv.getContext('2d'); cc.drawImage(img, 0, 0);
      const tx = Math.min(img.width - 1, Math.floor(h.uv.x * img.width));
      const ty = Math.min(img.height - 1, Math.floor((1 - h.uv.y) * img.height));
      const d = cc.getImageData(Math.max(0, tx - 3), Math.max(0, ty - 3), 7, 7).data;
      let rr = 0, gg = 0, bb = 0;
      for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
      texel = [(rr / 49) | 0, (gg / 49) | 0, (bb / 49) | 0];
    }
    return { px, py, d: +h.distance.toFixed(1),
      mat: m.type + (m.blending === 2 ? ' ADD' : ' norm') + ' op=' + m.opacity.toFixed(2) +
        ' col=' + (m.color ? m.color.getHexString() : '?'),
      uv: h.uv ? { u: +h.uv.x.toFixed(2), v: +h.uv.y.toFixed(2) } : null, texel,
      p: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(2), z: +h.point.z.toFixed(1) },
      second: all[1] ? all[1].object.material.type + ' d=' + all[1].distance.toFixed(1) : null };
  });
}, pts).catch(e => errors.push('ray: ' + e.message));
writeFileSync('shots/s91_ident.json', JSON.stringify(idents, null, 1));
console.log('IDENT:', JSON.stringify(idents));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
