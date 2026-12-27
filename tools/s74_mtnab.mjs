// s74: mountain rock-texture A/B at runtime — patch FIELD_FRAG string
// constants on the ridge material (ShaderMaterial), recompile, shoot the
// mid-band + closeup. Variants judge the "soft dark smudge" carried from s73.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4498;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  window.__ridgeMat = () => {
    let found = null;
    g.scene.traverse(o => {
      const m = o.material;
      if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) found = m;
    });
    return found;
  };
  window.__patch = (from, to) => {
    const m = window.__ridgeMat();
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    m.fragmentShader = m.__origFS;
    if (from) {
      if (!m.fragmentShader.includes(from)) return false;
      m.fragmentShader = m.fragmentShader.replace(from, to);
    }
    m.needsUpdate = true;
    return true;
  };
  window.__snap = (name, ex, ey, ez, tx, ty, tz, fov) => {
    const g = window.__game;
    g.camera.fov = fov || 55;
    g.camera.position.set(ex, ey, ez);
    g.camera.lookAt(tx, ty, tz);
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const variants = [
  { name: 's74m_cur', patch: null },
  // (a) albedo gain down: less tint contrast, keep normal detail
  { name: 's74m_gain115', patch: ['rt = texture2D(uRockDiff, tuv).rgb * 1.35', 'rt = texture2D(uRockDiff, tuv).rgb * 1.15'] },
  // (b) fade the tint earlier with distance, keep normal k
  { name: 's74m_fade85', patch: ['(1.0 - far * 0.62);\n  if (rockTexK', '(1.0 - far * 0.85);\n  if (rockTexK'] },
  // (c) coarser tile: 16 m/tile mips into grey at mid; 28 m keeps structure
  { name: 's74m_tile28', patch: ['vec2 tuv = vec2(t2 * 620.0, y / 16.0)', 'vec2 tuv = vec2(t2 * 354.0, y / 28.0)'] },
  // (d) tint lighter + coarser tile
  { name: 's74m_gain_tile', patch: ['rt = texture2D(uRockDiff, tuv).rgb * 1.35', 'rt = texture2D(uRockDiff, tuv).rgb * 1.20'] },
];
for (const v of variants) {
  const ok = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), v.patch);
  if (!ok) { console.log('PATCH FAILED for', v.name); continue; }
  await page.evaluate(() => window.__snap('mid', 0, 40, -330, 60, 160, -780, 55));
  await page.screenshot({ path: `shots/${v.name}_closeup.png` });
  await page.evaluate(() => window.__snap('mid', 0, 1.7, -225, 0, 90, -800, 60));
  await page.screenshot({ path: `shots/${v.name}_eye.png` });
  console.log('shot', v.name, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
