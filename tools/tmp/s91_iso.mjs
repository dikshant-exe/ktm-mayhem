// s91 ISO: which term owns the right giant's vertical drip streaks now?
// Kill sets adapted to the s91d shader (couloir/gullyShade lines re-grepped).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4642;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(false);
  g.dayNight.time = 10.5 / 24;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  const u = g.sky.field.uniforms;
  g.scene.fog.near = 70; g.scene.fog.far = 1670;
  u.uHazeAnchor.value = 520; u.uHazeBase.value = 30;
  const mesh = g.scene.getObjectByName('ridgeField');
  window.__origFS = mesh.material.fragmentShader;
  // report the exact couloir/gullyShade lines so kills can't go stale
  window.__grep = (re) => (window.__origFS.match(new RegExp(re, 'g')) || []);
  window.__cam = () => {
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
  };
  window.__KILLS = {
    base: [],
    no_coul: [
      ['snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.80);', 'snowCol = mix(snowCol, snowShadow, snowK * 0.0 * 0.60);'],
      ['snowCol = mix(snowCol, snowShadow, snowK * couloir * 0.95);', 'snowCol = mix(snowCol, snowShadow, snowK * 0.0 * 0.95);'],
    ],
    no_butt_rib: [
      ['smoothstep(0.08, 0.30, vButt) * giantBand', '0.0'],
      ['min(smoothstep(0.32, 0.46, rib) * mix(1.0, 2.2, giantBand), 1.0)', '0.0'],
    ],
    // mute OFF (restore full wrap swing) to see if the streaks are the muted
    // folds' residual or something else
    mute_off: [
      ['float noonFlat = giantBand * smoothstep(0.55, 0.85, uSunDir.y) * (1.0 - faceOwn);',
       'float noonFlat = 0.0;'],
    ],
  };
  window.__variant = (name) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    let fs = window.__origFS;
    for (const [a, b] of window.__KILLS[name]) {
      if (!fs.includes(a)) return 'MISSING: ' + a.slice(0, 60);
      fs = fs.split(a).join(b);
    }
    if (mesh.material.fragmentShader !== fs) {
      mesh.material.fragmentShader = fs;
      mesh.material.needsUpdate = true;
    }
    window.__pump(2);
    return 'ok';
  };
});
const coul = await page.evaluate(() => window.__grep('snowCol = mix\\(snowCol, snowShadow[^;]+;'));
console.log('COULLINES:', JSON.stringify(coul, null, 1));
for (const name of (process.argv[2] || 'base,no_coul,no_butt_rib,mute_off').split(',')) {
  await page.evaluate(() => window.__cam());
  const r = await page.evaluate((n) => window.__variant(n), name);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s91i_${name}.png`, timeout: 120000 });
  console.log('shot', name, r, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
