// s78: attribute the hard horizon line seen in mtn_closeup. Measure the pixel
// row of max vertical gradient, then A/B dome term kills.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4533;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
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
  let dome = null, ridge = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms) {
    if (m.uniforms.topColor) dome = m;
    if (m.uniforms.uRockDiff) ridge = m;
  } });
  window.__dome = dome; window.__ridge = ridge;
  window.__patchDome = (pairs) => {
    const m = window.__dome;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 40); fs = fs.replace(from, to); }
    m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
  };
  window.__patchRidge = (pairs) => {
    const m = window.__ridge;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 40); fs = fs.replace(from, to); }
    m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 220, -500); g.camera.lookAt(0, 260, -950);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
await page.evaluate(() => window.__snap());
await page.screenshot({ path: 'shots/s78_hz_base.png' });

// measure: brightness profile down a clear-sky column (x=640) and gradient
const prof = await page.evaluate(() => {
  const g = window.__game;
  const gl = g.renderer.getContext();
  const W = 1280, H = 720;
  const px = new Uint8Array(W * 4 * H);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const col = 640, out = [];
  for (let y = 380; y < 560; y++) {
    const sy = H - 1 - y; // readPixels origin is bottom-left
    const i = (sy * W + col) * 4;
    out.push({ y, r: px[i], g: px[i + 1], b: px[i + 2] });
  }
  // find max gradient
  let best = 0, by = -1;
  for (let k = 1; k < out.length; k++) {
    const d = Math.abs(out[k].r - out[k - 1].r) + Math.abs(out[k].g - out[k - 1].g) + Math.abs(out[k].b - out[k - 1].b);
    if (d > best) { best = d; by = out[k].y; }
  }
  return { best, by, sample: out.filter((_, i) => i % 12 === 0) };
});
console.log('PROFILE max jump', JSON.stringify(prof.best), 'at y', prof.by);
for (const s of prof.sample) console.log('y', s.y, s.r, s.g, s.b);

const kills = {
  domeFogMix: [['c = mix(uFogColor, c, smoothstep(-0.10, 0.004, vDir.y));', 'c = c;']],
  domeDust: [['c = mix(c, horizonColor * vec3(1.05, 1.0, 0.9), dust * (1.0 - nightFactor) * 0.4);', 'c = c;']],
  domeCloud: [['c = mix(c, cloudCol, cov * cfade * 0.9);', 'c = c;']],
  ridgeHz: [['hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', 'hz *= 1.0;']],
};
for (const [name, pairs] of Object.entries(kills)) {
  const r = await page.evaluate((pairs) => { const f = pairs[0][1]; const res = window.__patchDome(pairs); if (res === 'ok') return 'dome'; return window.__patchRidge(pairs) === 'ok' ? 'ridge' : 'none'; }, pairs);
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s78_hz_no_${name}.png` });
  console.log('kill', name, '->', r);
  // undo by re-patching to original handled below via reload
  await page.reload({ waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    let dome = null, ridge = null;
    g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms) {
      if (m.uniforms.topColor) dome = m;
      if (m.uniforms.uRockDiff) ridge = m;
    } });
    window.__dome = dome; window.__ridge = ridge;
    window.__patchDome = (pairs) => {
      const m = window.__dome;
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 40); fs = fs.replace(from, to); }
      m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
    };
    window.__patchRidge = (pairs) => {
      const m = window.__ridge;
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 40); fs = fs.replace(from, to); }
      m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
    };
    window.__snap = () => {
      const g = window.__game;
      g.camera.position.set(0, 220, -500); g.camera.lookAt(0, 260, -950);
      g.camera.updateMatrixWorld(true);
      window.__applyFog(0.5); window.__applyFog(0.5);
      g.renderer.render(g.scene, g.camera);
    };
  });
  await page.evaluate(() => window.__snap());
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
