// s96 azimuthal-wash A/B: HEAD wash (0.62, off 650-1000) vs stronger/wider
// washes. Poses: canyon_aerial + midband_closeup (the drapes) AND
// street_day_north (regression — the giants seen from the street at ~900 m
// previously kept their judged look because the wash faded there).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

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

async function pose(page, which) {
  await page.evaluate((which) => {
    const g = window.__game;
    g.monsoon.state = 'dry';
    g.monsoon.timer = 99999;
    g.monsoon.rain = 0;
    window.__pumpHidden(120);
    g.scene.fog.near = window.__fogDefault.near;
    g.scene.fog.far = window.__fogDefault.far;
    g.sky.field.uniforms.uHazeAnchor.value = window.__fogDefault.hazeAnchor;
    g.sky.field.uniforms.uHazeBase.value = window.__fogDefault.hazeBase;
    const cam = which === 'aerial' ? [[44, 0, -44], Math.PI, [60, 190, -80], [0, 60, -760], 520, 30]
      : which === 'midband' ? [[0, 0, -20], 0, [0, 12, -300], [0, 45, -480], null, null]
      : [[44, 0, -44], Math.PI, null, null, null, null];
    g.player.placeAt({ x: cam[0][0], y: 0, z: cam[0][2] }, cam[1]);
    window.__setPaused(false);
    window.__pumpHidden(600);
    window.__setPaused(false);
    g.dayNight.time = 10.5 / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    if (cam[2]) {
      g.camera.position.set(...cam[2]);
      g.camera.lookAt(...cam[3]);
      g.scene.fog.near = 70;
      g.scene.fog.far = 1670;
      if (cam[4] !== null) g.sky.field.uniforms.uHazeAnchor.value = cam[4];
      if (cam[5] !== null) g.sky.field.uniforms.uHazeBase.value = cam[5];
      if (which === 'midband') g.sky.field.uniforms.uHazeAnchor.value = 183;
    }
    window.__pump(2);
  }, which);
}

// liveness: the vertex shader must carry the arm's azMute line
async function live(page) {
  return await page.evaluate(() => {
    const fs = window.__game.scene.getObjectByName('ridgeField').material.vertexShader;
    const m = fs.match(/float azMute = ([\d.]+) \* smoothstep\(150\.0, 320\.0, distXZw\) \* \(1\.0 - smoothstep\(([\d.]+)\.0, ([\d.]+)\.0/);
    return m ? { k: +m[1], hi0: +m[2], hi1: +m[3] } : null;
  });
}

const VARIANTS = [
  ['head', ''],
  ['full', '?azmute=full'],
  ['k85', '?azmute=0.85,900,1400'],
];
for (const [name, qs] of VARIANTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => errors.push(name + ': ' + e.message));
  await boot(page, qs);
  const L = await live(page);
  const want = name === 'head' ? { k: 0.62, hi0: 650, hi1: 1000 } : name === 'full' ? { k: 1, hi0: 1400, hi1: 1900 } : { k: 0.85, hi0: 900, hi1: 1400 };
  if (!L || L.k !== want.k || L.hi0 !== want.hi0 || L.hi1 !== want.hi1) errors.push(name + ': WASH STATE WRONG ' + JSON.stringify(L));
  for (const p of ['aerial', 'midband', 'street']) {
    await pose(page, p);
    await page.screenshot({ path: `shots/s96az_${name}_${p}.png`, timeout: 45000 });
  }
  console.log('shot', name, JSON.stringify(L), errors[0] || ''); errors.length = 0;
  await page.close();
}
await browser.close(); server.kill(); process.exit(0);
