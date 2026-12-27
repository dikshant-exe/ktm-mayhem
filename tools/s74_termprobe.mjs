// s74: term-level bisect of the mountain CURTAINS (full-height vertical
// light/dark bands on the giants — the s73 carry "snow giants read soft").
// Each probe zeroes ONE shader term; the mtn_north_eye pose crops the main
// peak. If curtains survive every kill they are BAKED GEOMETRY (flutes),
// not shader.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4511;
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
await page.waitForTimeout(1000);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  window.__unstub = () => { g.renderer.render = real; };
  let found = null;
  g.scene.traverse(o => {
    const m = o.material;
    if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uHazeBase && m.uniforms.uSunDir) found = m;
  });
  window.__ridge = found;
  window.__origFrag = found ? found.fragmentShader : null;
});
console.log('ridge found:', await page.evaluate(() => !!window.__ridge));

const PROBES = [
  ['baseline', []],
  ['no_snowpatch', [['float patchK = mix(0.30, 1.0, smoothstep(0.28, 0.74, snowPatch));', 'float patchK = 1.0;']]],
  ['no_couloir', [['float couloir = smoothstep(0.40, 0.52, rib)', 'float couloir = 0.0 * smoothstep(0.40, 0.52, rib)']]],
  ['no_gully', [['alb *= 1.0 - gulK * 0.15;', 'alb *= 1.0;']]],
  ['no_scour', [['float scourK = smoothstep(0.55, 0.70, scour)', 'float scourK = 0.0 * smoothstep(0.55, 0.70, scour)']]],
  ['no_pat', [['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'col *= 1.0;']]],
  ['no_snowtex', [['float snowTexK = snowK * (1.0 - far * 0.45);', 'float snowTexK = 0.0;']]],
  ['no_rocktex', [['float rockTexK = smoothstep(0.30, 0.55, steep)', 'float rockTexK = 0.0 * smoothstep(0.30, 0.55, steep)']]],
  ['no_strata', [['float stratK = smoothstep(0.52, 0.80, strat)', 'float stratK = 0.0 * smoothstep(0.52, 0.80, strat)']]],
];

for (const [name, reps] of PROBES) {
  const ok = await page.evaluate((reps) => {
    const m = window.__ridge;
    let f = window.__origFrag;
    for (const [a, b] of reps) {
      if (!f.includes(a)) return 'MISSING: ' + a;
      f = f.split(a).join(b);
    }
    m.fragmentShader = f;
    m.needsUpdate = true;
    return 'ok';
  }, reps);
  if (ok !== 'ok') console.log(name, ok);
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -225);
    cam.lookAt(0, 90, -800);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s74p_${name}.png`, timeout: 120000 });
  console.log('shot', name, errors[0] || '');
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
