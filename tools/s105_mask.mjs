// s105 giant mask census at the street mountain camera (0,1.7,-238) ->
// (0,90,-800): render each gate field as grayscale and pixel-stat the cap +
// rock rects. Goal: re-key the dead couloir/gully family against MEASURED
// field distributions instead of another kill round.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4512;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 400)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) window.__mats.push(m); });
  window.__patch = (pairs) => {
    for (const m of window.__mats) {
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 60); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true;
    }
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -238);
    cam.lookAt(0, 90, -800);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  };
});
// mask vars are inserted right before the lighting col line so every field
// above it exists; each renders ONE field as grayscale (no lighting/haze)
const ANCHOR = 'vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)';
const VAR = {
  m_vflute: [[ANCHOR, `gl_FragColor = vec4(vec3(vFlute * 4.0), 1.0); return;\n` + ANCHOR]],
  m_rib: [[ANCHOR, `gl_FragColor = vec4(vec3(rib), 1.0); return;\n` + ANCHOR]],
  m_couloir: [[ANCHOR, `float _c = smoothstep(0.32, 0.46, rib) * (1.0 - far * 0.18)
                * mix(mix(smoothstep(0.28, 0.50, steep), 0.5, far * 0.6), smoothstep(0.14, 0.30, steep), giantBand)
                * mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand);
              gl_FragColor = vec4(vec3(_c), 1.0); return;\n` + ANCHOR]],
  m_couloir_re: [[ANCHOR, `float _c = smoothstep(0.30, 0.42, rib) * (1.0 - far * 0.18)
                * smoothstep(0.14, 0.30, steep) * smoothstep(0.008, 0.04, vFlute);
              gl_FragColor = vec4(vec3(_c), 1.0); return;\n` + ANCHOR]],
  m_snowk: [[ANCHOR, `gl_FragColor = vec4(vec3(snowK), 1.0); return;\n` + ANCHOR]],
  m_steep: [[ANCHOR, `gl_FragColor = vec4(vec3(steep), 1.0); return;\n` + ANCHOR]],
  m_gband: [[ANCHOR, `gl_FragColor = vec4(vec3(giantBand), 1.0); return;\n` + ANCHOR]],
};
console.log('mats:', await page.evaluate(() => window.__mats.length));
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s105m_${name}.png` });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, se.length ? 'SHADERERR ' + se[0].slice(0, 160) : 'ok');
  errs.length = 0;
}
await browser.close(); server.kill();
// stats: cap rect + rock rect + histogram buckets over the LEFT GIANT frame
for (const [name] of Object.entries(VAR)) {
  const f = `shots/s105m_${name}.png`;
  if (!fs.existsSync(f)) continue;
  const png = PNG.sync.read(fs.readFileSync(f));
  const report = (x, y, w, h) => {
    const hist = new Array(10).fill(0); let n = 0, s = 0;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const o = (j * png.width + i) * 4;
      const L = (png.data[o] + png.data[o + 1] + png.data[o + 2]) / 3 / 255;
      hist[Math.min(9, L * 10 | 0)]++; s += L; n++;
    }
    return `mean ${(s / n).toFixed(3)} frac>0.1 ${hist.slice(1).reduce((a, b) => a + b, 0) / n | 0}e-2 buckets ${hist.map(v => (100 * v / n).toFixed(0)).join(',')}`;
  };
  console.log(name, 'cap:', report(250, 90, 250, 170), '| rock:', report(170, 250, 390, 150));
}
process.exit(0);
