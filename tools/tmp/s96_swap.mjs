// s96: object-level bisect of the midband drapes. One boot, midband pose,
// then: default material -> flat-white Basic -> white Lambert -> white Basic
// with scene fog disabled. Bands surviving flat-white Basic can only be
// depth(fog); bands on none of them are not the ridge mesh.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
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
  // pose: midband_closeup verbatim
  g.player.placeAt({ x: 0, y: 0, z: -20 }, 0);
  g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  window.__setPaused(false);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  g.camera.position.set(0, 12, -300);
  g.camera.lookAt(0, 45, -480);
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  g.sky.field.uniforms.uHazeAnchor.value = 183;
  window.__pump(2);
});

const TH = await page.evaluate(() => {
  const g = window.__game;
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  const mesh = g.scene.getObjectByName('ridgeField');
  if (!window.__ridgeMat) window.__ridgeMat = mesh.material;
  return true;
});

const shots = [
  ['default', null, true],
  ['whiteBasic', 'basic', true],
  ['whiteLambert', 'lambert', true],
  ['whiteBasic_nofog', 'basic', false],
];
for (const [name, matKind, fog] of shots) {
  await page.evaluate(([mk, f]) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    const TH = g.THREE;
    if (!mk) mesh.material = window.__ridgeMat;
    else if (mk === 'basic') {
      if (!window.__wb) window.__wb = new TH.MeshBasicMaterial({ color: 0xffffff });
      mesh.material = window.__wb;
    } else if (mk === 'lambert') {
      if (!window.__wl) window.__wl = new TH.MeshLambertMaterial({ color: 0xffffff });
      mesh.material = window.__wl;
    }
    g.scene.fog.near = f ? 70 : 99999;
    g.scene.fog.far = f ? 1670 : 99999;
    window.__pump(2);
  }, [matKind, fog]);
  await page.screenshot({ path: `shots/s96sw_${name}.png`, timeout: 45000 });
  console.log('shot', name, errors[0] || ''); errors.length = 0;
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
