// s75: is the left giant's snow chevron a shader term or baked relief?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4498;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  let found = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) found = m; });
  window.__m = found;
  window.__patch = (from, to) => {
    const m = window.__m;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    m.fragmentShader = m.__origFS;
    if (from) { if (!m.fragmentShader.includes(from)) return 'MISS: ' + from.slice(0, 40); m.fragmentShader = m.fragmentShader.replace(from, to); }
    m.needsUpdate = true;
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    g.camera.fov = 55; g.camera.position.set(0, 40, -330); g.camera.lookAt(60, 160, -780);
    g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const kills = [
  { name: 's75z_cur', patch: null },
  { name: 's75z_nopatch', patch: ['float patchK = mix(0.55, 1.0, smoothstep(0.30, 0.60, snowPatch));', 'float patchK = 1.0;'] },
  { name: 's75z_nocouloir', patch: ['float couloir = smoothstep(0.40, 0.52, rib)', 'float couloir = 0.0 * rib'] },
  { name: 's75z_noscour', patch: ['float scourK = smoothstep(0.55, 0.70, scour)', 'float scourK = 0.0 * scour'] },
  { name: 's75z_nosnowtex', patch: ['float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;'] },
  { name: 's75z_noflat', patch: ['snowCol = mix(snowCol, snowShadow, snowK * couloir * 0.95);', 'snowCol = snowCol;'] },
];
for (const k of kills) {
  const r = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), k.patch);
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/${k.name}.png` });
  console.log('shot', k.name, r, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
