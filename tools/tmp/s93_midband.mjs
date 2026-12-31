// s93b: rayback through the straight horizontal line in the midband_closeup
// pose (camera 0,12,-300 -> look 0,45,-480, hazeAnchor 183). Scan rows
// 380..560 for a constant-y full-width luminance step, then raycast.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0;
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
  performance.now = () => { t += 16.7; return t; };
});
const killf = process.argv[3] || '';
await page.goto('http://localhost:4173/' + (killf ? `?killfield=${killf}` : ''), { waitUntil: 'load' });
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
});
await page.evaluate(() => window.__pumpHidden(30));
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -20 }, 0);
  g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  g.camera.position.set(0, 12, -300);
  g.camera.lookAt(0, 45, -480);
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  g.sky.field.uniforms.uHazeAnchor.value = 183;
  window.__pump(2);
});

const shot = `shots/${process.argv[2] || 's93'}_midband${killf ? '_kill'+killf : ''}.png`;
await page.screenshot({ path: shot, timeout: 45000 });

// For each candidate row y, compute the mean |step| across sampled columns:
// a straight full-width line = a row where MOST columns step the same way.
const png = PNG.sync.read(readFileSync(shot));
const lum = (x, y) => {
  const i = (png.width * y + x) << 2;
  return png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11;
};
let best = [];
for (let y = 360; y < 580; y++) {
  let up = 0, dn = 0, n = 0;
  for (let x = 20; x < 1260; x += 40) {
    const d = lum(x, y - 3) - lum(x, y + 3);
    n++; if (d > 8) up++; else if (d < -8) dn++;
  }
  best.push({ y, up, dn, n });
}
best.sort((a, b) => (Math.max(b.up, b.dn)) - (Math.max(a.up, a.dn)));
console.log('TOP ROWS (y, up, dn):', JSON.stringify(best.slice(0, 8)));
const lineY = best[0].up >= best[0].dn ? best[0].y : best[0].y;
const dir = best[0].up >= best[0].dn ? 1 : -1;
console.log('line row:', lineY, 'dir', dir);

const pixels = [];
for (let x = 60; x <= 1220; x += 140) pixels.push([x, lineY - 25 * dir]);
for (let x = 60; x <= 1220; x += 140) pixels.push([x, lineY + 25 * dir]);
const idents = await page.evaluate(([pixels]) => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster(); ray.far = 3000;
  return pixels.map(([px, py]) => {
    const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
    ray.setFromCamera(ndc, g.camera);
    const all = ray.intersectObjects(g.scene.children, true).filter(x => x.object.isMesh);
    if (!all.length) return { px, py, miss: true };
    const h = all[0];
    return {
      px, py, d: +h.distance.toFixed(0),
      obj: (h.object.name || h.object.type),
      fi: h.faceIndex,
      p: { x: +h.point.x.toFixed(0), y: +h.point.y.toFixed(1), z: +h.point.z.toFixed(0) },
      r: +Math.hypot(h.point.x, h.point.z).toFixed(0),
    };
  });
}, [pixels]).catch(e => { errors.push('ray: ' + e.message); return null; });
console.log('IDENT:', JSON.stringify(idents));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
