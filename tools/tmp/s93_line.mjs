// s93: identify the straight full-width horizontal line across the mid-hills
// (s92 CARRY, visible in canyon_aerial + midband_closeup). Shoot the aerial
// pose, find the line's screen y per column via a luminance-step scan, then
// raycast back through those pixels (far=3000) and report world position.
// Hypothesis to test: hits land on a constant radius ring (ridge apron start
// at r~1150) or a constant-z boundary, i.e. a terrain zone edge, not haze.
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
  let t = 0; performance.now = () => { t += 16.7; return t += 16.7; };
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
  window.__fogDefault = {
    near: g.scene.fog.near, far: g.scene.fog.far,
    hazeAnchor: g.sky.field.uniforms.uHazeAnchor.value,
    hazeBase: g.sky.field.uniforms.uHazeBase.value,
  };
});
await page.evaluate(() => window.__pumpHidden(30));

// aerial pose from sweep.mjs
await page.evaluate(() => {
  const g = window.__game;
  g.scene.fog.near = window.__fogDefault.near;
  g.scene.fog.far = window.__fogDefault.far;
  g.sky.field.uniforms.uHazeAnchor.value = 520;
  g.sky.field.uniforms.uHazeBase.value = 30;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  g.camera.position.set(60, 190, -80);
  g.camera.lookAt(0, 60, -760);
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  window.__pump(2);
});

const shot = 'shots/s93_line_aerial.png';
await page.screenshot({ path: shot, timeout: 45000 });

// find the line: per column, the strongest downward luminance step in the
// lower half (line = straight horizontal edge where hills get hazier below)
const png = PNG.sync.read(readFileSync(shot));
const lum = (x, y) => {
  const i = (png.width * y + x) << 2;
  return png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11;
};
const rows = [];
for (let x = 60; x < 1220; x += 60) {
  let best = null;
  for (let y = 300; y < 700; y++) {
    const d = lum(x, y - 6) - lum(x, y + 6);
    if (!best || d > best.d) best = { y, d: +d.toFixed(1) };
  }
  rows.push([x, best.y, best.d]);
}
console.log('EDGE PER COLUMN [x, y, step]:', JSON.stringify(rows));
const ys = rows.filter(r => r[2] > 18).map(r => r[1]);
console.log('strong-step ys:', JSON.stringify(ys));

// raycast through line pixels (and 40px either side) with a long far plane
const pixels = [];
for (const r of rows) { if (r[2] > 18) pixels.push([r[0], r[1] - 30]); pixels.push([r[0], r[1] + 30]); }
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
      obj: (h.object.name || h.object.type) + ' idx' + (h.faceIndex ?? '?'),
      p: { x: +h.point.x.toFixed(0), y: +h.point.y.toFixed(1), z: +h.point.z.toFixed(0) },
      r: +Math.hypot(h.point.x, h.point.z).toFixed(0),
      hits: all.slice(0, 3).map(x => (x.object.name || x.object.type) + '@' + x.distance.toFixed(0)),
    };
  });
}, [pixels]).catch(e => { errors.push('ray: ' + e.message); return null; });
console.log('IDENT:', JSON.stringify(idents, null, 1));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
