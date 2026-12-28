// s82 probe: the front-lit noon giant's rock body reads smooth-pale. Term-kill
// battery + pixel stats over the rock-body region to find what (if anything)
// contributes visible structure there, and how much haze eats.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4541;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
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
      if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 60);
      fs = fs.split(from).join(to);
    }
    m.fragmentShader = fs; m.needsUpdate = true;
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 1.7, -225); g.camera.lookAt(0, 90, -800);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const K = {
  nostrat: [['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK', 'alb = mix(alb, alb, 0.0 * stratK']],
  nodet: [['float detGate = steep * (1.0 - far2 * 0.78)', 'float detGate = 0.0 * steep']],
  nocouloir: [['float gullyShade = smoothstep(0.06, 0.32, vFlute)', 'float gullyShade = 0.0 * vFlute']],
  nofar2: [['wrap = mix(wrap, 0.52, far2 * 0.12);', '']],
  nosnow: [['col = mix(col, snowCol, snowK);', 'col = mix(col, snowCol, 0.0 * snowK);']],
  nohaze: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = mix(col, hazeTint, clamp(hz, 0.0, 1.0) * 0.15);']],
  onlystrat: [
    ['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK', 'alb = mix(alb, alb * vec3(0.25, 0.28, 0.34), stratK'],
  ],
};
const names = ['baseline', 'nostrat', 'nodet', 'nocouloir', 'nofar2', 'nosnow', 'nohaze', 'onlystrat'];
const results = {};
for (const name of names) {
  const r = await page.evaluate((pairs) => {
    const ok = window.__patchAll(pairs);
    if (ok !== 'ok') return { err: ok };
    window.__snap();
    const gl = window.__game.renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // rock-body region of the LEFT giant in this view (readPixels is y-up;
    // the body sits between the snowline and the plain)
    const x0 = Math.floor(w * 0.16), x1 = Math.floor(w * 0.34);
    const yTop = Math.floor(h * 0.38), yBot = Math.floor(h * 0.62);
    let n = 0, sr = 0, sg = 0, sb = 0, s2 = 0;
    const lum = [];
    for (let y = yTop; y < yBot; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = (y * w + x) * 4;
      const L = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      lum.push(L); sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; n++;
    }
    const mean = lum.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
    // row-mean profile spread (structure at >5px scale only)
    const rows = [];
    for (let y = yTop; y < yBot; y += 4) {
      let s = 0, c = 0;
      for (let x = x0; x < x1; x += 2) { const i = (y * w + x) * 4; s += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; c++; }
      rows.push(s / c);
    }
    const rmean = rows.reduce((a, b) => a + b, 0) / rows.length;
    const rsd = Math.sqrt(rows.reduce((a, b) => a + (b - rmean) ** 2, 0) / rows.length);
    return { mean: +mean.toFixed(1), sd: +sd.toFixed(2), rowSd: +rsd.toFixed(2), rgb: [sr / n | 0, sg / n | 0, sb / n | 0] };
  }, K[name]).catch(e => ({ err: e.message.slice(0, 120) }));
  results[name] = r;
  console.log(name.padEnd(10), JSON.stringify(r));
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
