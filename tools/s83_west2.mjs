// s83 west probe 2: split the final haze mix on the west golden view.
// preHaze = ridge body colour before the veil; tint = hazeTint alone.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const stats = (file, zones) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  const out = {};
  for (const [name, [fx0, fx1, fy0, fy1]] of Object.entries(zones)) {
    const x0 = Math.floor(png.width * fx0), x1 = Math.floor(png.width * fx1);
    const y0 = Math.floor(png.height * fy0), y1 = Math.floor(png.height * fy1);
    let n = 0, sr = 0, sg = 0, sb = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * png.width + x) * 4;
      sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; n++;
    }
    out[name] = [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
  }
  return out;
};
const PORT = 4565;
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
const CH = {
  real: [],
  preHaze: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', '']],
  tint: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = hazeTint;']],
  noAlpenglow: [['col *= mix(vec3(1.0), duskMult, uGlowK * (0.55 + 0.30 * clamp(y / 200.0, 0.0, 1.0)));', '']],
};
for (const [name, pairs] of Object.entries(CH)) {
  await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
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
    const mats = [];
    g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) mats.push(m); });
    window.__m = mats[0];
    window.__patchAll = (pairs) => {
      const m = window.__m;
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) {
        if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 70);
        fs = fs.split(from).join(to);
      }
      m.fragmentShader = fs; m.needsUpdate = true;
      return 'ok';
    };
    window.__snap = () => {
      const g = window.__game;
      g.camera.position.set(0, 1.7, -225); g.camera.lookAt(-600, 90, -225);
      g.camera.updateMatrixWorld(true);
      window.__applyFog(0.5); window.__applyFog(0.5);
      g.renderer.render(g.scene, g.camera);
    };
  });
  if (pairs.length) {
    const st = await page.evaluate((p) => window.__patchAll(p), pairs);
    if (st !== 'ok') { console.log(name, 'PATCH FAIL', st); continue; }
  }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s83w2_${name}.png` });
  console.log(name, JSON.stringify(stats(`shots/s83w2_${name}.png`, { giant: [0.55, 0.85, 0.15, 0.45], sky: [0.60, 0.75, 0.05, 0.12] })));
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
