// s90: A/B the noon wrap-mute depth on the live build (no rebuild loop).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4646;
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
  window.__variant = (f) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    let fs = window.__origFS;
    const a1 = 'wrap = mix(wrap, 0.62 + (wrap - 0.62) * 0.40, noonFlat);';
    const b1 = 'wrap = mix(wrap, 0.62 + (wrap - 0.62) * ' + f + ', noonFlat);';
    const a2 = 'wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * 0.40, noonFlat);';
    const b2 = 'wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * ' + f + ', noonFlat);';
    if (!fs.includes(a1) || !fs.includes(a2)) return 'MISSING';
    fs = fs.split(a1).join(b1).split(a2).join(b2);
    mesh.material.fragmentShader = fs;
    mesh.material.needsUpdate = true;
    window.__pump(2);
    return 'ok';
  };
});
for (const f of ['0.40', '0.25', '0.15', '0.08']) {
  await page.evaluate(() => window.__cam());
  const r = await page.evaluate((x) => window.__variant(x), f);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s90m_${f}.png`, timeout: 120000 });
  console.log('shot mute', f, r, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
