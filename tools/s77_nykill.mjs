// s77: kill ambient n.y dependence — final shading discriminator.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4508;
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
  window.__snap = (ex, ey, ez, tx, ty, tz, fov) => {
    const g = window.__game;
    g.camera.fov = fov; g.camera.position.set(ex, ey, ez); g.camera.lookAt(tx, ty, tz);
    g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const cam = [0, 1.7, -225, 0, 90, -800, 55];
const kills = [
  { name: 's77n_cur', patch: null },
  { name: 's77n_nyny_rock', patch: ['vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift) + uSunCol * (0.08 + 1.50 * wrap));', 'vec3 col = alb * (uAmbCol * (0.55 + 0.42 * 0.8 + skyLift) + uSunCol * (0.08 + 1.50 * wrap));'] },
  { name: 's77n_nyny_snow', patch: ['vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * n.y) + uSunCol * (0.22 + 1.30 * wrapS));', 'vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * 0.8) + uSunCol * (0.22 + 1.30 * wrapS));'] },
  { name: 's77n_nyny_both', patch: null },
];
// combined: apply both kills at once
for (const k of kills) {
  if (k.name === 's77n_nyny_both') {
    const r1 = await page.evaluate(() => window.__patch('vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift) + uSunCol * (0.08 + 1.50 * wrap));', 'vec3 col = alb * (uAmbCol * (0.55 + 0.42 * 0.8 + skyLift) + uSunCol * (0.08 + 1.50 * wrap));'));
    const r2 = await page.evaluate(() => window.__patch('vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * n.y) + uSunCol * (0.22 + 1.30 * wrapS));', 'vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * 0.8) + uSunCol * (0.22 + 1.30 * wrapS));'));
    await page.evaluate((c) => window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]), cam);
    await page.screenshot({ path: 'shots/s77n_nyny_both_eye.png' });
    console.log('shot s77n_nyny_both', r1, r2, errors[0] || ''); errors.length = 0;
    continue;
  }
  const r = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), k.patch);
  await page.evaluate((c) => window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]), cam);
  await page.screenshot({ path: `shots/${k.name}_eye.png` });
  console.log('shot', k.name, r, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
