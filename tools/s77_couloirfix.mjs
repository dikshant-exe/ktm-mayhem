// s77: couloir fix variants — tighten threshold/dilution, judge visually.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4516;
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
  window.__patchAll = (pairs) => {
    const m = window.__m;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) {
      if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 50);
      fs = fs.replace(from, to);
    }
    m.fragmentShader = fs; m.needsUpdate = true;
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
const RIB = 'float rib = vnRingL(t2 * 2.6, y2 / 110.0, 160.0, 1.0, 5.3)\n            * vnRingL(t2 * 2.6 + 0.17, y2 / 170.0, 160.0, 1.0, 1.7);';
const COU = `  float couloir = smoothstep(0.40, 0.52, rib) * (1.0 - far * 0.18)
                * mix(smoothstep(0.28, 0.50, steep), 0.5, far * 0.6);`;
const variants = [
  { name: 'vA_thresh', pairs: [[
    'float couloir = smoothstep(0.40, 0.52, rib) * (1.0 - far * 0.18)',
    'float couloir = smoothstep(0.48, 0.58, rib) * (1.0 - far * 0.18)']] },
  { name: 'vB_nodilute', pairs: [[
    '* mix(smoothstep(0.28, 0.50, steep), 0.5, far * 0.6);',
    '* smoothstep(0.28, 0.50, steep);']] },
  { name: 'vC_fademore', pairs: [[
    'float couloir = smoothstep(0.40, 0.52, rib) * (1.0 - far * 0.18)',
    'float couloir = smoothstep(0.44, 0.56, rib) * (1.0 - far * 0.5)']] },
  { name: 'vD_abomb', pairs: [[
    '* mix(smoothstep(0.28, 0.50, steep), 0.5, far * 0.6);',
    '* smoothstep(0.34, 0.52, steep) * (0.5 + 0.5 * smoothstep(0.30, 0.52, rib));']] },
];
for (const v of variants) {
  const r = await page.evaluate((p) => window.__patchAll(p), v.pairs);
  await page.evaluate((c) => window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]), cam);
  await page.screenshot({ path: `shots/s77cf_${v.name}_eye.png` });
  console.log('shot', v.name, r, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
