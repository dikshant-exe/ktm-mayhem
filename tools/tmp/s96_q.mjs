// s96 generic query-shot: node tools/tmp/s96_q.mjs <prefix> <query> [poses]
// Boots the game with <query>, shoots canyon_aerial + midband_closeup
// (+ street_day_north if 'street' in poses). One boot for all poses.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const prefix = process.argv[2] || 'q';
const qs = process.argv[3] || '';
const poses = (process.argv[4] || 'aerial,midband').split(',');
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
    const cam = which === 'aerial' ? [[44, -44], Math.PI, [60, 190, -80], [0, 60, -760], [520, 30]]
      : which === 'midband' ? [[0, -20], 0, [0, 12, -300], [0, 45, -480], [183, null]]
      : [[44, -44], Math.PI, null, null, null];
    g.player.placeAt({ x: cam[0][0], y: 0, z: cam[0][1] }, cam[1]);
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
      if (cam[4][0] !== null) g.sky.field.uniforms.uHazeAnchor.value = cam[4][0];
      if (cam[4][1] !== null) g.sky.field.uniforms.uHazeBase.value = cam[4][1];
    }
    window.__pump(2);
  }, which);
}

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await boot(page);
for (const p of poses) {
  await pose(page, p);
  await page.screenshot({ path: `shots/${prefix}_${p}.png`, timeout: 45000 });
  console.log('shot', p, errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
