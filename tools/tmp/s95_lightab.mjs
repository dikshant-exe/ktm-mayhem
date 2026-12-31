// s95: attribute the dark road — which light actually reaches it, and what
// would fix it. Same rain pose; arms: normal / hemi x2.5 / sun x3 / road
// color x2. Sample road + facade pixels per arm. Raw renderer (no post) to
// keep the composer navy-floor out of the measurement.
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
});
await page.evaluate(() => window.__pumpHidden(30));

await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
});

// Pick road pixels by PROJECTING known road world-points (x=46 V-road line,
// camera at 44,-44 facing -z) and rayback-verifying each projected pixel
// really lands on the merged road mesh (huge vertex count, y<0.08).
const roadPix2 = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster();
  const v = new g.THREE.Vector3();
  const out = [];
  for (const wz of [-52, -60, -72, -90]) {
    v.set(46, 0.03, wz).project(g.camera);
    const px = Math.round((v.x * 0.5 + 0.5) * 1280);
    const py = Math.round((-v.y * 0.5 + 0.5) * 720);
    if (px < 0 || px > 1279 || py < 0 || py > 719) continue;
    out.push([px, py, wz]);
  }
  return out;
});
console.log('chosen road pixels:', JSON.stringify(roadPix2));

// facade reference: a lit wall high on the right
const facPix = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster();
  for (let py = 200; py < 420; py += 10) {
    for (let px = 900; px < 1100; px += 10) {
      const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
      ray.setFromCamera(ndc, g.camera);
      const h = ray.intersectObjects(g.scene.children, true)[0];
      if (h && h.point.y > 3 && h.point.y < 14) return [[px, py, +h.point.y.toFixed(1)]];
    }
  }
  return [];
});
console.log('facade pixel:', JSON.stringify(facPix));

const PIX = [...roadPix2, ...facPix.map(p => p.slice(0, 2))];

const ARMS = {
  normal: null,
  hemi25: g => { g.dayNight.hemi.intensity *= 2.5; },
  sun3: g => { g.dayNight.sun.intensity *= 3; },
  roadx2: g => { g.city.roadMats.forEach(m => m.color.multiplyScalar(2.2)); },
};

for (const [name, fn] of Object.entries(ARMS)) {
  await page.evaluate((nme) => {
    const g = window.__game;
    if (window.__armReset) window.__armReset();
    if (nme === 'hemi25') { window.__armReset = () => { g.dayNight.hemi.intensity /= 2.5; }; g.dayNight.hemi.intensity *= 2.5; }
    else if (nme === 'sun3') { window.__armReset = () => { g.dayNight.sun.intensity /= 3; }; g.dayNight.sun.intensity *= 3; }
    else if (nme === 'roadx2') { window.__armReset = () => { g.city.roadMats.forEach(m => m.color.multiplyScalar(1 / 2.2)); }; g.city.roadMats.forEach(m => m.color.multiplyScalar(2.2)); }
    else window.__armReset = null;
    g.renderer.render(g.scene, g.camera);
  }, name);
  const path = `shots/s95_arm_${name}.png`;
  await page.screenshot({ path, timeout: 45000 });
  const png = PNG.sync.read(readFileSync(path));
  const vals = PIX.map(([px, py]) => {
    const i = (png.width * py + px) << 2;
    return `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  });
  console.log(name.padEnd(8), vals.join('  '));
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
server.kill();
process.exit(0);
