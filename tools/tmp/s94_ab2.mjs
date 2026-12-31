// s94 round 5 A/B: rounds 1-4 (couloir/gully/wrap/patch/sasn kills) all left
// the aerial snow bands IDENTICAL — none of the painted terms or sastrugi
// normals is the carrier. Remaining candidates: the baked vNorm itself
// (per-vertex normals encode the flute corrugation, lit by direct sun) and
// the two texture-normal perturbations + detGate relief. Kill each in turn;
// if vnorm kills the bands, the streaks are BAKED into the vertex normals.
// Same boot pattern as s94_ab.mjs (one server, page re-goto per variant,
// replace-liveness asserted before trusting any shot).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const errors = [];

async function boot(page, qs) {
  await page.addInitScript(() => {
    let t = 0; performance.now = () => { t += 16.7; return t; };
    const cbs = [];
    window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
    window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
  });
  await page.goto('http://localhost:4173/' + qs, { waitUntil: 'load' });
  const got = await page.evaluate(() => location.search);
  if (got !== qs) throw new Error(`query dead: "${got}" want "${qs}"`);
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
}

// canyon_aerial pose verbatim (hazeAnchor 520 + hazeBase 30, monsoon pinned dry)
async function aerialPose(page) {
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.state = 'dry';
    g.monsoon.timer = 99999;
    g.monsoon.rain = 0;
    window.__pumpHidden(120);
    g.scene.fog.near = window.__fogDefault.near;
    g.scene.fog.far = window.__fogDefault.far;
    g.sky.field.uniforms.uHazeAnchor.value = window.__fogDefault.hazeAnchor;
    g.sky.field.uniforms.uHazeBase.value = window.__fogDefault.hazeBase;
    g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
    window.__setPaused(false);
    window.__pumpHidden(600);
    window.__setPaused(false);
    g.dayNight.time = 10.5 / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    g.scene.fog.near = 70;
    g.scene.fog.far = 1670;
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 520;
    u.uHazeBase.value = 30;
    window.__pump(2);
  });
}

function crop(src, x0, y0, w, h, out) {
  const img = PNG.sync.read(readFileSync(src));
  const p = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = ((y + y0) * img.width + (x + x0)) * 4, di = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) p.data[di + c] = img.data[si + c];
  }
  writeFileSync(out, PNG.sync.write(p));
}

const VARIANTS = [
  ['def', ''],
  ['det', '?killfield=det'],
  ['rockn', '?killfield=rockn'],
  ['snown', '?killfield=snown'],
  ['vnorm', '?killfield=vnorm'],
  ['vnorm30', '?killfield=vnorm30'],
];
for (const [name, qs] of VARIANTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => errors.push(name + ': ' + e.message));
  await boot(page, qs);
  const ok = await page.evaluate(([n]) => {
    const mesh = window.__game.scene.getObjectByName('ridgeField');
    const f = mesh.material.fragmentShader;
    const gone = {
      det: 'detGate * 1.15',
      rockn: 'rockTexK * 0.5',
      snown: 'snowTexK * 0.9',
    };
    if (n in gone) return !f.includes(gone[n]);
    if (n === 'vnorm') return f.includes('normalize(mix(vNorm, vec3(0.0, 1.0, 0.0), 0.7))');
    if (n === 'vnorm30') return f.includes('normalize(mix(vNorm, vec3(0.0, 1.0, 0.0), 0.3))');
    return true;
  }, [name]);
  if (!ok) errors.push(name + ': REPLACE DEAD (anchor still present)');
  await aerialPose(page);
  await page.screenshot({ path: `shots/s94b_${name}.png`, timeout: 45000 });
  crop(`shots/s94b_${name}.png`, 600, 0, 680, 340, `shots/s94b_${name}_crop.png`);
  console.log('shot', name, errors[0] || ''); errors.length = 0;
  await page.close();
}
await browser.close(); server.kill(); process.exit(0);
