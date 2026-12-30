// s90: A/B crisp + strong shade terms at two mute depths, live build.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4647;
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
  window.__variant = (mode) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    let fs = window.__origFS;
    const sub = (a, b) => { if (!fs.includes(a)) return 'MISSING: ' + a.slice(0, 40); fs = fs.split(a).join(b); };
    if (mode !== 'live') {
      const mute = mode === 'crisp25' ? '0.25' : '0.15';
      sub('wrap = mix(wrap, 0.62 + (wrap - 0.62) * 0.40, noonFlat);',
          'wrap = mix(wrap, 0.62 + (wrap - 0.62) * ' + mute + ', noonFlat);');
      sub('wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * 0.40, noonFlat);',
          'wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * ' + mute + ', noonFlat);');
      // crisper + stronger shade (giant-band sides of the mixes)
      sub('* mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.02, 0.10, vFlute), giantBand);',
          '* mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand);');
      sub('float gullyShade = min(mix(smoothstep(0.06, 0.32, vFlute), smoothstep(0.02, 0.14, vFlute), giantBand)',
          'float gullyShade = min(mix(smoothstep(0.06, 0.32, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand)');
      sub('snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.60);',
          'snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.80);');
      sub('couloir = min(couloir * mix(1.0, 2.4, giantBand), 1.0);',
          'couloir = min(couloir * mix(1.0, 3.0, giantBand), 1.0);');
    }
    if (fs !== mesh.material.fragmentShader) {
      mesh.material.fragmentShader = fs;
      mesh.material.needsUpdate = true;
    }
    window.__pump(2);
    return 'ok';
  };
});
for (const mode of ['live', 'crisp25', 'crisp15']) {
  await page.evaluate(() => window.__cam());
  const r = await page.evaluate((m) => window.__variant(m), mode);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s90c_${mode}.png`, timeout: 120000 });
  console.log('shot', mode, r, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
