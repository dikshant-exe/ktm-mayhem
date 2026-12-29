// s84 term masks: which ridge terms actually fire on the street-facing giant
// caps at noon. Each variant renders the term itself as grayscale.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4595;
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
const MIXLINE = 'col = mix(col, snowCol, snowK);';
const VAR = {
  m_couloir: [[MIXLINE, `col = vec3(couloir * snowK);`]],
  m_gully: [[MIXLINE, `col = vec3(gullyShade * snowK);`]],
  m_snowk: [[MIXLINE, `col = vec3(snowK);`]],
  m_flute: [[MIXLINE, `col = vec3(smoothstep(0.08, 0.28, vFlute));`]],
  m_rib: [[MIXLINE, `col = vec3(smoothstep(0.32, 0.46, rib) * (1.0 - far * 0.18));`]],
};
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s84m_${name}.png` });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, 'ok', se.length ? 'SHADERERR ' + se[0].slice(0, 120) : '');
  errs.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
