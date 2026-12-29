// s85 round 2: front chroma alternation (buttK front leg + gully strength),
// on top of the accepted round-1 set (terrace+albdeep). One seed, one page.
//  street cam (gameplay view of the front) and closeup cam (midband2).
// Regions measured with pngjs: front mounds, giant body (depth-inversion
// check), terrace stripe band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4615;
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
  window.__snap = (pose) => {
    const g = window.__game;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    if (pose === 'street') { cam.position.set(0, 1.7, -225); cam.lookAt(0, 90, -800); }
    else { cam.position.set(0, 12, -300); cam.lookAt(0, 45, -480); }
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
const stats = (file, x0, x1, y0, y1) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  let n = 0, s = 0, s2 = 0, r = 0, g = 0, b = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * png.width + x) * 4;
    const R = png.data[i], G = png.data[i + 1], B = png.data[i + 2];
    const L = (R + G + B) / 3; s += L; s2 += L * L; n++; r += R; g += G; b += B;
  }
  const mean = s / n;
  return { m: +mean.toFixed(1), sd: +Math.sqrt(s2 / n - mean * mean).toFixed(1), rgb: [Math.round(r / n), Math.round(g / n), Math.round(b / n)] };
};
const report = (name, pose) => {
  const f = `shots/s85ab_${name}_${pose}.png`;
  const front = pose === 'street' ? [500, 780, 320, 440] : [200, 1080, 350, 719];
  const giant = pose === 'street' ? [200, 420, 180, 300] : null;
  const stripe = pose === 'street' ? [200, 1080, 460, 520] : [200, 1080, 470, 520];
  const out = { front: stats(f, ...front), stripe: stats(f, ...stripe) };
  if (giant) out.giant = stats(f, ...giant);
  console.log(name, pose, JSON.stringify(out), errs.some(e => /Shader|GLSL|compil/i.test(e)) ? 'SHADERERR' : '');
  errs.length = 0;
};
const TERRACE = 'float terraceMelt = 1.0 - smoothstep(110.0, 240.0, dist);';
const FOOT = 'vec3 foot = vec3(0.372, 0.388, 0.290);';
const MID = 'vec3 mid  = vec3(0.318, 0.352, 0.322);';
const BUTT = 'float buttK = smoothstep(0.08, 0.30, vButt) * giantBand\n              * (1.0 - snowK * 0.85) * (1.0 - far * 0.3);';
const RGULLY = 'col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.7, 0.95, giantBand));';
const VAR = {
  base: [
    [TERRACE, 'float terraceMelt = 1.0 - smoothstep(60.0, 140.0, dist);'],
    [FOOT, 'vec3 foot = vec3(0.330, 0.350, 0.264);'],
    [MID, 'vec3 mid  = vec3(0.284, 0.316, 0.282);'],
  ],
  gully2: [
    [TERRACE, 'float terraceMelt = 1.0 - smoothstep(60.0, 140.0, dist);'],
    [FOOT, 'vec3 foot = vec3(0.330, 0.350, 0.264);'],
    [MID, 'vec3 mid  = vec3(0.284, 0.316, 0.282);'],
    [RGULLY, 'col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.88, 0.95, giantBand));'],
  ],
  butt: [
    [TERRACE, 'float terraceMelt = 1.0 - smoothstep(60.0, 140.0, dist);'],
    [FOOT, 'vec3 foot = vec3(0.330, 0.350, 0.264);'],
    [MID, 'vec3 mid  = vec3(0.284, 0.316, 0.282);'],
    [BUTT, 'float buttK = smoothstep(0.08, 0.30, vButt) * mix(0.55, 1.0, giantBand)\n              * (1.0 - snowK * 0.85) * (1.0 - far * 0.3);'],
  ],
  combo2: [
    [TERRACE, 'float terraceMelt = 1.0 - smoothstep(60.0, 140.0, dist);'],
    [FOOT, 'vec3 foot = vec3(0.330, 0.350, 0.264);'],
    [MID, 'vec3 mid  = vec3(0.284, 0.316, 0.282);'],
    [RGULLY, 'col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.88, 0.95, giantBand));'],
    [BUTT, 'float buttK = smoothstep(0.08, 0.30, vButt) * mix(0.55, 1.0, giantBand)\n              * (1.0 - snowK * 0.85) * (1.0 - far * 0.3);'],
  ],
};
console.log('mats:', await page.evaluate(() => window.__mats.length));
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  for (const pose of ['street', 'closeup']) {
    await page.evaluate((p) => window.__snap(p), pose);
    await page.screenshot({ path: `shots/s85ab_${name}_${pose}.png` });
    report(name, pose);
  }
}
await browser.close(); server.kill(); process.exit(0);
