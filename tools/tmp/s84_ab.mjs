// s84 noon satin A/B: which lever closes the giant read — geo band contrast,
// chroma banding, or the haze far-cap cut. Street camera, noon, PAUSED
// (s84 trap: 150s day cycle + unpaused runtime drifts the pose hours).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4594;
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
  window.__setPaused(true); // freeze step() BEFORE anything else drifts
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
const GEO_LINE = `alb *= mix(1.0, mix(0.85, 1.12, smoothstep(0.30, 0.70, geoBand)), giantBand * (1.0 - snowK * 0.75));`;
const BANDK_LINE = `float bandK = 0.50 + 0.35 * smoothstep(540.0, 800.0, rBand);`;
const VAR = {
  base: [],
  no_geo: [[GEO_LINE, `;`]],
  geo_strong: [[GEO_LINE, `alb *= mix(1.0, mix(0.68, 1.32, smoothstep(0.30, 0.70, geoBand)), giantBand * (1.0 - snowK * 0.75));`]],
  geo_chroma: [[GEO_LINE, `float geoB = mix(0.68, 1.32, smoothstep(0.30, 0.70, geoBand));
  alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75));`]],
  haze_cut: [[BANDK_LINE, `float bandK = 0.50 + 0.18 * smoothstep(540.0, 800.0, rBand);`]],
  combo: [
    [GEO_LINE, `float geoB = mix(0.68, 1.32, smoothstep(0.30, 0.70, geoBand));
  alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75));`],
    [BANDK_LINE, `float bandK = 0.50 + 0.18 * smoothstep(540.0, 800.0, rBand);`],
  ],
};
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s84ab_${name}.png` });
  const shaderErrs = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, 'ok', shaderErrs.length ? 'SHADERERR ' + shaderErrs[0].slice(0, 120) : '');
  errs.length = 0;
}
console.log('mats:', await page.evaluate(() => window.__mats.length));
await browser.close(); server.kill(); process.exit(0);
