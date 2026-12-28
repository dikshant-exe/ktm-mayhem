// s82 gate visualization: does strata/steep/vFlute fire on the front-lit noon
// giant's rock BODY (below the snowline)? Hypothesis: s81b's concave aprons
// sagged the lower body under the steep gates, silently killing structure.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4543;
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
    g.camera.position.set(0, 1.7, -225); g.camera.lookAt(0, 90, -800);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const V = {
  gates: [['col *= uNightK;', 'col = vec3(steep * 2.5, stratK, min(vFlute * 3.0, 1.0));']],
  stratElev: [['col *= uNightK;', 'col = vec3(smoothstep(130.0, 175.0, y), smoothstep(148.0, 185.0, y), giantBand);']],
  steepMap: [['col *= uNightK;', 'col = vec3(smoothstep(0.14, 0.30, steep), smoothstep(0.30, 0.52, steep), steep * 3.0);']],
};
for (const [name, pairs] of Object.entries(V)) {
  const st = await page.evaluate((p) => window.__patchAll(p), pairs);
  if (st !== 'ok') { console.log(name, 'PATCH FAIL', st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s82_v_${name}.png` });
  console.log('shot', name);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
