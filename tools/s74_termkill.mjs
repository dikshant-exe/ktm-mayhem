// s74: term-kill A/B — which FIELD_FRAG term makes the mid-band smudges?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4499;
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
const kills = [
  { name: 's74k_cur', patch: null },
  // kill rock TEXTURE tint entirely (keep procedural terms)
  { name: 's74k_norocktex', patch: ['vec3 rt = texture2D(uRockDiff, tuv).rgb * 1.35;', 'vec3 rt = vec3(1.0);'] },
  // kill gully streaks
  { name: 's74k_nogul', patch: ['alb *= 1.0 - gulK * 0.15;', 'alb *= 1.0;'] },
  // kill broad 2D patches
  { name: 's74k_nopat', patch: ['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'col *= 1.0;'] },
  // kill strata
  { name: 's74k_nostrat', patch: ['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.55);', 'alb = alb;'] },
  // kill rock albedo band (steep faces -> rock colour)
  { name: 's74k_norockalb', patch: ['alb = mix(alb, rock, smoothstep(0.30, 0.62, steep) * (1.0 - smoothstep(105.0, 145.0, y)));', 'alb = alb;'] },
];
for (const k of kills) {
  const r = await page.evaluate((p) => window.__patch(p ? p[0] : null, p ? p[1] : null), k.patch);
  await page.evaluate(() => window.__snap(0, 40, -330, 60, 160, -780, 55));
  await page.screenshot({ path: `shots/${k.name}_closeup.png` });
  console.log('shot', k.name, r, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
