// s84 couloir gate fix A/B: relax the vFlute gate on the giant band only.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4605;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 400)); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => {
  document.querySelector('#startBtn')?.click();
});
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
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 60); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true;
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
const COUL_GATE = `                * smoothstep(0.08, 0.28, vFlute);`;
const GULLY_LINE = `float gullyShade = smoothstep(0.06, 0.32, vFlute) * (1.0 - far * 0.3);`;
const BANDK_LINE = `float bandK = 0.50 + 0.35 * smoothstep(540.0, 800.0, rBand);`;
const GEO_LINE = `alb *= mix(1.0, mix(0.85, 1.12, smoothstep(0.30, 0.70, geoBand)), giantBand * (1.0 - snowK * 0.75));`;
const GEO_CHROMA = `float geoB = mix(0.68, 1.32, smoothstep(0.30, 0.70, geoBand));
  alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75));`;
const COUL_FIX = `                * mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.02, 0.10, vFlute), giantBand);
  couloir = min(couloir * mix(1.0, 2.4, giantBand), 1.0);`;
const GULLY_FIX = `float gullyShade = min(mix(smoothstep(0.06, 0.32, vFlute), smoothstep(0.02, 0.14, vFlute), giantBand) * mix(1.0, 1.8, giantBand), 1.0) * (1.0 - far * 0.3);`;
const ROCKGULLY_APP = `col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.7, 0.95, giantBand));`;
const ALB_ANCHOR = `  alb = mix(alb, rock, smoothstep(0.30, 0.62, steep)
    * (1.0 - mix(smoothstep(105.0, 145.0, y), smoothstep(165.0, 200.0, y), giantBand)));`;
const darken = (v) => ALB_ANCHOR + `
  alb = mix(alb, vec3(${v[0]}, ${v[1]}, ${v[2]}), giantBand * 0.85);`;
const ROCKRIB = ROCKGULLY_APP + `
  float rockRib = min(smoothstep(0.32, 0.46, rib) * mix(1.0, 2.2, giantBand), 1.0) * (1.0 - snowK) * (1.0 - far * 0.15);
  col = mix(col, col * vec3(0.50, 0.57, 0.78), rockRib * mix(0.35, 0.85, giantBand));`;
const FULL = [
  [COUL_GATE, COUL_FIX], [GULLY_LINE, GULLY_FIX], [GEO_LINE, GEO_CHROMA],
  [ROCKGULLY_APP, ROCKRIB], [BANDK_LINE, `float bandK = 0.50 + 0.18 * smoothstep(540.0, 800.0, rBand);`],
];
const VAR = { base: [] };
import { PNG } from 'pngjs';
import fs from 'node:fs';
const stats = (file) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  let n = 0, sr = 0, sg = 0, sb = 0, s2 = 0;
  for (let y = 150; y < 320; y++) for (let x = 250; x < 1030; x++) {
    const i = (y * png.width + x) * 4;
    const L = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; s2 += L; n++;
  }
  const mean = s2 / n;
  let varr = 0;
  for (let y = 150; y < 320; y++) for (let x = 250; x < 1030; x++) {
    const i = (y * png.width + x) * 4;
    const L = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    varr += (L - mean) * (L - mean);
  }
  return { mean: Math.round(mean), sd: Math.round(Math.sqrt(varr / n)), rgb: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] };
};
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s84fz_${name}.png` });
  console.log(name, JSON.stringify(stats(`shots/s84fz_${name}.png`)));
  console.log(name, 'patchpresent:', await page.evaluate((n) => {
    const fs = window.__mats[0].fragmentShader;
    return { hz035: fs.includes('float hz = 0.35;'), bandk: fs.includes('0.10 * smoothstep(540.0'), dark: fs.includes('0.052') };
  }), JSON.stringify(stats(`shots/s84fz_${name}.png`)));
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, 'ok', se.length ? 'SHADERERR ' + se[0].slice(0, 120) : '');
  errs.length = 0;
}
console.log('UNIFORMS', JSON.stringify(await page.evaluate(() => {
  const u = window.__mats[0].uniforms;
  const o = {};
  for (const k of ['uHazeK', 'uHazeBase', 'uHazeAnchor', 'uHazeColor', 'uDayK']) {
    const v = u[k] && u[k].value;
    if (v === undefined) { o[k] = null; continue; }
    o[k] = v.isVector3 ? v.toArray().map(x => +x.toFixed(2)) : +Number(v).toFixed(4);
  }
  return o;
})));
await browser.close(); server.kill(); process.exit(0);
