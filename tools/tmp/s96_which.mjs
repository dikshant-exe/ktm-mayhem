// s96: WHERE do the drapes live? One boot, aerial pose, hide matrix:
//   ref      — everything visible
//   nofield  — g.sky.field.mesh hidden (ridgefield peaks gone; analytic
//              cylinders are also hidden at HEAD, so mountains vanish)
//   nocloud  — dome uCloudAmt=0 (sky clouds gone, mountains intact)
//   both     — field hidden + clouds off
// Bands surviving nofield are NOT the ridge mesh. Bands surviving nocloud
// are NOT dome clouds. Bands on neither arm are something else entirely.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const errors = [];

async function boot(page) {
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
    window.__fogDefault = {
      near: g.scene.fog.near, far: g.scene.fog.far,
      hazeAnchor: g.sky.field.uniforms.uHazeAnchor.value,
      hazeBase: g.sky.field.uniforms.uHazeBase.value,
    };
  });
  await page.evaluate(() => window.__pumpHidden(30));
}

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

// Stripe metric: for a horizontal row of pixels, contrast = mean |d luminance|
// between adjacent samples across the mountain band. Regular vertical bands
// -> high mean adjacent delta.
function rowContrast(src, y0, y1) {
  const img = PNG.sync.read(readFileSync(src));
  let acc = 0, n = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = 1; x < img.width; x++) {
      const i = (y * img.width + x) * 4, j = (y * img.width + x - 1) * 4;
      const l1 = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
      const l0 = 0.299 * img.data[j] + 0.587 * img.data[j + 1] + 0.114 * img.data[j + 2];
      acc += Math.abs(l1 - l0); n++;
    }
  }
  return acc / n;
}

const ARMS = [
  ['ref', () => {}],
  ['nofield', (g) => { g.sky.field.mesh.visible = false; }],
  ['nocloud', (g) => { g.sky.domeUniforms.uCloudAmt.value = 0; }],
  ['both', (g) => { g.sky.field.mesh.visible = false; g.sky.domeUniforms.uCloudAmt.value = 0; }],
];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errors.push(e.message));
await boot(page);
for (const [name, fn] of ARMS) {
  await aerialPose(page);
  await page.evaluate(({ src }) => {
    const g = window.__game;
    const fn = eval('(' + src + ')');
    fn(g);
    window.__pump(2);
  }, { src: fn.toString() });
  const shot = `shots/s96wh_${name}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });
  // mountain band rows (aerial shot: giants occupy y 60-400)
  const c = rowContrast(shot, 150, 350);
  console.log('shot', name, 'stripeContrast', c.toFixed(3), errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
