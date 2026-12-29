// s84 h-test: hard couloir shadows painted into the snow mix, giant band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const stats = (file) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  let n = 0, s2 = 0;
  for (let y = 150; y < 320; y++) for (let x = 250; x < 1030; x++) {
    const i = (y * png.width + x) * 4;
    s2 += (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3; n++;
  }
  const mean = s2 / n;
  let v = 0;
  for (let y = 150; y < 320; y++) for (let x = 250; x < 1030; x++) {
    const i = (y * png.width + x) * 4;
    const L = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    v += (L - mean) * (L - mean);
  }
  return { mean: Math.round(mean), sd: Math.round(Math.sqrt(v / n)) };
};
const PORT = 4608;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(true);
  g.dayNight.time = 0.5;
  window.__mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) window.__mats.push(m); });
  window.__patch = (pairs) => {
    for (const m of window.__mats) {
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs2 = m.__origFS;
      for (const [from, to] of pairs) { if (!fs2.includes(from)) return 'MISS ' + from.slice(0, 60); fs2 = fs2.split(from).join(to); }
      m.fragmentShader = fs2; m.needsUpdate = true;
    }
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 1.7, -225);
    g.camera.lookAt(0, 90, -800);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const SNOWMIX = 'col = mix(col, snowCol, snowK);';
const COULHARD = SNOWMIX + `
  col = mix(col, vec3(0.08, 0.12, 0.28), snowK * smoothstep(0.32, 0.40, rib) * (1.0 - far * 0.15) * mix(0.35, 1.0, giantBand));`;
const BANDK_LINE = 'float bandK = 0.50 + 0.35 * smoothstep(540.0, 800.0, rBand);';
const VAR = {
  base: [],
  h1_coulhard: [[SNOWMIX, COULHARD]],
  h2_coulhard_cut: [[SNOWMIX, COULHARD], [BANDK_LINE, 'float bandK = 0.50 + 0.10 * smoothstep(540.0, 800.0, rBand);']],
};
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  const shot = `shots/s84h_${name}.png`;
  await page.screenshot({ path: shot });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, JSON.stringify(stats(shot)), se.length ? 'SHADERERR ' + se[0].slice(0, 120) : '');
  errs.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
