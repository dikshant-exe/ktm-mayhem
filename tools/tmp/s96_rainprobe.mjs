// s96: re-probe the rain road at HEAD after the s95 grade taper + wet albedo lift.
// One boot, two variants (rain=1 / rain=0) at the identical street pose,
// sample a column of road pixels + a facade reference pixel, rayback each
// sample to its surface, and dump the live light/material state so the
// darkness can be attributed (albedo lerp vs light dim vs AO vs fog).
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
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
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

const PX = [ // road column down frame centre + facade + kerb references
  [640, 690, 'road near'],
  [640, 560, 'road mid'],
  [640, 430, 'road far'],
  [830, 430, 'facade right'],
  [420, 620, 'kerb left'],
];

for (const variant of ['rain', 'dry']) {
  await page.evaluate((rn) => {
    const g = window.__game;
    g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
    g.monsoon.state = rn ? 'rain' : 'dry';
    g.monsoon.timer = 99999; g.monsoon.rain = rn;
    window.__setPaused(false);
    window.__pumpHidden(600);
    g.dayNight.time = 14 / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    window.__pump(2);
  }, variant === 'rain' ? 1 : 0);

  const shot = `shots/s96_probe_${variant}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });

  const state = await page.evaluate(() => {
    const g = window.__game;
    const rc = g.city.roadMats[0];
    return {
      roadColor: '#' + rc.color.getHexString(), roadRough: +rc.roughness.toFixed(3),
      sun: +g.dayNight.sun.intensity.toFixed(2), hemi: +g.dayNight.hemi.intensity.toFixed(2),
      hemiColor: '#' + g.dayNight.hemi.color.getHexString(),
      ambient: g.dayNight.ambient ? +g.dayNight.ambient.intensity.toFixed(2) : null,
      fogNear: +g.scene.fog.near.toFixed(1), fogFar: +g.scene.fog.far.toFixed(1),
      fogColor: '#' + g.scene.fog.color.getHexString(),
      rain: +g.monsoon.rain.toFixed(2), sunH: +g.dayNight.sunHeight.toFixed(2),
      toneExp: g.renderer.toneMappingExposure,
    };
  });

  const png = PNG.sync.read(readFileSync(shot));
  const samples = PX.map(([px, py, label]) => {
    const i = (png.width * py + px) << 2;
    return { label, px, py, rgb: [png.data[i], png.data[i + 1], png.data[i + 2]] };
  });

  const hits = await page.evaluate(([pts]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster(); ray.far = 200;
    return pts.map(([px, py]) => {
      const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
      ray.setFromCamera(ndc, g.camera);
      const h = ray.intersectObjects(g.scene.children, true)[0];
      if (!h) return null;
      return {
        px, py,
        obj: h.object.name || h.object.type,
        mat: h.object.material && h.object.material.type,
        pos: h.point.toArray().map(v => +v.toFixed(1)),
        dist: +h.distance.toFixed(1),
      };
    });
  }, [PX.map(([px, py]) => [px, py])]);

  console.log(`\n=== ${variant.toUpperCase()} ===`);
  console.log('STATE:', JSON.stringify(state));
  for (const s of samples) console.log('PIX', s.label, s.px, s.py, s.rgb.join(','));
  for (const h of hits) console.log('HIT', JSON.stringify(h));
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
server.kill();
process.exit(0);
