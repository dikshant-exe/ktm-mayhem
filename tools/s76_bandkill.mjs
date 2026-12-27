// s76: term-kill on the pale horizontal band with hard edges that spans the
// PLAIN in plain_mid / oblique / eye wide views (the s75 carry "base-haze
// band" — it has sharpened). Candidates: height-keyed valley haze (base 1.32),
// fog-parity mix, bandK 540-800 ring, uHazeAnchor onset, directional lifts,
// or an albedo band (kill-all-haze baseline).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4496;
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
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uHazeBase) found = m; });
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
const cams = [
  ['plainmid', 0, 180, -150, 0, 0, -500, 55],
  ['oblique', 0, 42, -260, 0, 8, -560, 55],
  ['eye', 0, 1.7, -225, 0, 90, -800, 55],
];
const kills = [
  { name: 's76_cur', patch: null },
  // all haze off: if the band survives, it is albedo/geometry, not haze
  { name: 's76_nohz', patch: ['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = col;'] },
  { name: 's76_nobasehaze', patch: ['hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', 'hz *= 1.0;'] },
  { name: 's76_noparity', patch: ['hz = mix(fogF, hz, hbK);', 'hz = hz;'] },
  { name: 's76_noband', patch: ['hz *= mix(1.0, bandK, hbK);', 'hz *= 1.0;'] },
  { name: 's76_noanchor', uniform: ['uHazeAnchor', 0] },
  { name: 's76_noflank', patch: ['hz *= mix(1.0, 1.0 + airK * (0.55 + 0.30 * lowSun) * flank * uDayK, hbK);', 'hz *= 1.0;'] },
  { name: 's76_noanti', patch: ['hz *= mix(1.0, 1.0 + dayClear * 0.35 * (1.0 - flank) * uDayK + lowSun * 0.85 * (1.0 - flank) * uDayK, hbK);', 'hz *= 1.0;'] },
  { name: 's76_notint', patch: ['hazeTint = mix(hazeTint, vec3(0.47, 0.60, 0.76), (1.0 - flank) * dayClear * uDayK * 0.9);', 'hazeTint = hazeTint;'] },
];
for (const k of kills) {
  for (const cn of ['plainmid', 'oblique', 'eye']) {
    const c = cams.find(x => x[0] === cn);
    const r = await page.evaluate((k) => {
      if (k.uniform) { window.__m.uniforms[k.uniform[0]].value = k.uniform[1]; return 'uniform'; }
      return window.__patch(k.patch ? k.patch[0] : null, k.patch ? k.patch[1] : null);
    }, k);
    await page.evaluate((c) => window.__snap(c[1], c[2], c[3], c[4], c[5], c[6], c[7]), c);
    await page.screenshot({ path: `shots/${k.name}_${cn}.png` });
    console.log('shot', k.name, cn, r, errors[0] || ''); errors.length = 0;
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
