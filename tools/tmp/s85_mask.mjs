// s85 mid-band mask census: which ridge terms paint the foothill front
// (r 430-640) at the s85_noon_midband2 camera. Each variant renders one
// term as grayscale; PNG stats (mean/sd) over the hill region printed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4611;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 400)); });
// s84c trap #3: stub RAF so the paused game can never re-render over the
// probe view; rendering happens only via __pump / explicit render calls.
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
    cam.position.set(0, 12, -300);
    cam.lookAt(0, 45, -480);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  };
});
const stats = (file) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  let n = 0, s = 0, s2 = 0;
  for (let y = 350; y < 719; y++) for (let x = 200; x < 1080; x++) {
    const i = (y * png.width + x) * 4;
    const L = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    s += L; s2 += L * L; n++;
  }
  const mean = s / n;
  return { mean: +mean.toFixed(1), sd: +Math.sqrt(s2 / n - mean * mean).toFixed(1) };
};
const MIXLINE = 'col = mix(col, snowCol, snowK);';
const VAR = {
  m_final: [],
  m_alb: [[MIXLINE, `col = alb;`]],
  m_scrub: [[MIXLINE, `col = vec3(scrubG);`]],
  m_dry: [[MIXLINE, `col = vec3(smoothstep(0.58, 0.78, dryN) * (1.0 - smoothstep(70.0, 160.0, y)) * 0.4);`]],
  m_gul: [[MIXLINE, `col = vec3(gulK);`]],
  m_vflute: [[MIXLINE, `col = vec3(vFlute);`]],
  m_rockw: [[MIXLINE, `col = vec3(smoothstep(0.30, 0.62, steep) * (1.0 - smoothstep(105.0, 145.0, y)));`]],
};
console.log('mats:', await page.evaluate(() => window.__mats.length));
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s85m_${name}.png` });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, JSON.stringify(stats(`shots/s85m_${name}.png`)), se.length ? 'SHADERERR ' + se[0].slice(0, 120) : '');
  errs.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
