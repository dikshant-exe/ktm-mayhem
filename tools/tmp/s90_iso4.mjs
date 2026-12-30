// s90 ISO4: on top of no_all4 (butt/rockrib/couloir/gully killed), what
// owns the residual cap bands? patchK / snowN grain / snow photo / wrapmute.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4645;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 300)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = []; window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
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
  window.__cam = () => {
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
  };
  const A4 = [
    ['smoothstep(0.08, 0.30, vButt) * giantBand', '0.0'],
    ['min(smoothstep(0.32, 0.46, rib) * mix(1.0, 2.2, giantBand), 1.0)', '0.0'],
    ['snowCol = mix(snowCol, snowShadow, snowK * couloir * 0.95);',
     'snowCol = mix(snowCol, snowShadow, snowK * 0.0 * 0.95);'],
    ['snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.60);',
     'snowCol = mix(snowCol, snowShadow, snowK * 0.0 * 0.60);'],
  ];
  window.__KILLS = {
    a4: A4,
    a4_nopatch: [...A4, ['snowK *= patchK;', 'snowK *= 1.0;']],
    a4_nosnown: [...A4, ['float snowGate = snowK * (1.0 - far2 * 0.55);', 'float snowGate = 0.0;']],
    a4_nosnowtex: [...A4, ['float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;']],
    a4_nowrapmute: [...A4, ['float noonFlat = giantBand * smoothstep(0.55, 0.85, uSunDir.y);',
                            'float noonFlat = 0.0;']],
    a4_all: [...A4,
      ['snowK *= patchK;', 'snowK *= 1.0;'],
      ['float snowGate = snowK * (1.0 - far2 * 0.55);', 'float snowGate = 0.0;'],
      ['float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;'],
    ],
  };
  window.__variant = (name) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    let fs = window.__origFS;
    for (const [a, b] of window.__KILLS[name]) {
      if (!fs.includes(a)) return 'MISSING: ' + a.slice(0, 50);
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
const variants = process.argv[2] ? process.argv[2].split(',')
  : ['a4', 'a4_nopatch', 'a4_nosnown', 'a4_nosnowtex', 'a4_nowrapmute', 'a4_all'];
for (const name of variants) {
  await page.evaluate(() => window.__cam());
  const r = await page.evaluate((n) => window.__variant(n), name);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s90i4_${name}.png`, timeout: 120000 });
  console.log('shot', name, r, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
