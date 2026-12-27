// s75: term-kill A/B on the s74 carries.
//  A. dark smudge stains across the foothill band (oblique_plain + closeup)
//  B. pale horizontal band with a hard edge across the foothill rim
//  C. radial "theater curtain" folds on the apron at grazing angles
//  D. flat satin giant faces (no broad form)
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
const cams = [
  ['closeup', 0, 40, -330, 60, 160, -780, 55],
  ['oblique', 0, 42, -260, 0, 8, -560, 55],
  ['eye', 0, 1.7, -225, 0, 90, -800, 55],
];
const kills = [
  { name: 's75_cur', patch: null },
  // A: rock TEXTURE tint only (normals stay)
  { name: 's75_norocktint', patch: ['vec3 rt = texture2D(uRockDiff, tuv).rgb * 1.35;', 'vec3 rt = vec3(1.0);'] },
  { name: 's75_norocknor', patch: ['n = normalize(n + rockTexK * 0.5 * (rn.x * Tg + rn.y * vec3(0.0, 1.0, 0.0)));', 'n = n;'] },
  { name: 's75_nogul', patch: ['alb *= 1.0 - gulK * 0.15;', 'alb *= 1.0;'] },
  { name: 's75_nopat', patch: ['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'col *= 1.0;'] },
  { name: 's75_nostrat', patch: ['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.55);', 'alb = alb;'] },
  // B: the pale horizontal band candidates
  { name: 's75_nobasehaze', patch: ['hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', 'hz *= 1.0;'] },
  { name: 's75_noparity', patch: ['hz = mix(fogF, hz, hbK);', 'hz = hz;'] },
  // A2: paddy mosaic on terraces (the tan/green blotch field)
  { name: 's75_nofield', patch: ['alb = mix(alb, palb, fieldK', 'alb = mix(alb, palb, fieldK * 0.0 //'] },
];
for (const k of kills) {
  for (const [cn, ex, ey, ez, tx, ty, tz, fov] of cams) {
    const r = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), k.patch);
    await page.evaluate(() => window.__snap(0, 0, 0, 0, 0, 0, 55)); // no-op reset not needed; real snap below
    await page.evaluate((c) => window.__snap(c[1], c[2], c[3], c[4], c[5], c[6], c[7]), cams.find(c => c[0] === cn));
    await page.screenshot({ path: `shots/${k.name}_${cn}.png` });
    console.log('shot', k.name, cn, r, errors[0] || ''); errors.length = 0;
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
