// s77 round 2: kill the snow-structure shader terms (couloir/scour/patch/detrelief).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4503;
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
const cams = [['eye', 0, 1.7, -225, 0, 90, -800, 55], ['rightzoom', 0, 1.7, -225, 270, 170, -733, 30]];
const kills = [
  { name: 's77b_cur', patch: null },
  { name: 's77b_nocouloir', patch: ['float couloir = smoothstep(0.40, 0.52, rib)', 'float couloir = 0.0 * smoothstep(0.40, 0.52, rib)'] },
  { name: 's77b_noscour', patch: ['float scourK = smoothstep(0.55, 0.70, scour)', 'float scourK = 0.0 * smoothstep(0.55, 0.70, scour)'] },
  { name: 's77b_nopatch', patch: ['float patchK = mix(0.55, 1.0, smoothstep(0.30, 0.60, snowPatch));', 'float patchK = 1.0;'] },
  { name: 's77b_nodetrelief', patch: ['n = normalize(n - detGate * 1.15 * ((gx / em) * T + (gy / em) * vec3(0.0, 1.0, 0.0)));', 'n = n;'] },
];
for (const k of kills) {
  for (const cn of ['eye', 'rightzoom']) {
    const cam = cams.find(c => c[0] === cn);
    const r = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), k.patch);
    await page.evaluate((c) => window.__snap(c[1], c[2], c[3], c[4], c[5], c[6], c[7]), cam);
    await page.screenshot({ path: `shots/${k.name}_${cn}.png` });
    console.log('shot', k.name, cn, r, errors[0] || ''); errors.length = 0;
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
