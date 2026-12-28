// s82 probe v2: patch -> render -> page.screenshot -> pngjs stats. Sanity kill
// (red albedo) proves patches reach the GPU before trusting the battery.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4542;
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
  const mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) mats.push(m); });
  window.__m = mats[0]; window.__nmats = mats.length;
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
    g.camera.position.set(0, 1.7, -225); g.camera.lookAt(0, 90, -800);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const K = {
  baseline: [],
  sanity_red: [['vec3 foot = vec3(0.372, 0.388, 0.290);', 'vec3 foot = vec3(0.9, 0.1, 0.1);']],
  nostrat: [['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK', 'alb = mix(alb, alb, 0.0 * stratK']],
  nodet: [['float detGate = steep * (1.0 - far2 * 0.78)', 'float detGate = 0.0 * steep']],
  nocouloir: [['float gullyShade = smoothstep(0.06, 0.32, vFlute)', 'float gullyShade = 0.0 * vFlute']],
  nofar2: [['wrap = mix(wrap, 0.52, far2 * 0.12);', '']],
  nosnow: [['col = mix(col, snowCol, snowK);', 'col = mix(col, snowCol, 0.0 * snowK);']],
  nohaze: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = mix(col, hazeTint, clamp(hz, 0.0, 1.0) * 0.15);']],
  deepstrat: [['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK', 'alb = mix(alb, alb * vec3(0.22, 0.25, 0.31), stratK']],
};
const names = Object.keys(K);
const out = {};
for (const name of names) {
  const st = await page.evaluate((pairs) => ({ ok: window.__patchAll(pairs), nmats: window.__nmats }), K[name]);
  if (st.ok !== 'ok') { console.log(name, 'PATCH FAIL', st.ok); continue; }
  await page.evaluate(() => window.__snap());
  const file = `shots/s82_k_${name}.png`;
  await page.screenshot({ path: file });
  const png = PNG.sync.read(fs.readFileSync(file));
  // LEFT giant rock body in screen coords (y down): x 16-34%, y 34-58%
  const x0 = Math.floor(png.width * 0.16), x1 = Math.floor(png.width * 0.34);
  const y0 = Math.floor(png.height * 0.34), y1 = Math.floor(png.height * 0.58);
  let n = 0, sr = 0, sg = 0, sb = 0; const lum = []; const rows = [];
  for (let y = y0; y < y1; y++) {
    let rs = 0, rc = 0;
    for (let x = x0; x < x1; x++) {
      const i = (y * png.width + x) * 4;
      const L = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
      lum.push(L); sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; n++; rs += L; rc++;
    }
    rows.push(rs / rc);
  }
  const mean = lum.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const rmean = rows.reduce((a, b) => a + b, 0) / rows.length;
  const rsd = Math.sqrt(rows.reduce((a, b) => a + (b - rmean) ** 2, 0) / rows.length);
  out[name] = { mean: +mean.toFixed(1), sd: +sd.toFixed(2), rowSd: +rsd.toFixed(2), rgb: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] };
  console.log(name.padEnd(11), JSON.stringify(out[name]));
}
fs.writeFileSync('shots/s82_probe2.json', JSON.stringify(out, null, 1));
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
