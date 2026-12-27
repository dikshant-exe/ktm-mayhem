// s78b: paint probe — which system owns the pale band under the line?
// dome below-horizon -> magenta; ridge haze tint -> magenta; ridge plain.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4535;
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
  window.__patch = (which, pairs) => {
    const m = which === 'dome' ? window.__dome : window.__ridge;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 40); fs = fs.split(from).join(to); }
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
const shots = {
  base: [],
  domeMagenta: [['smoothstep(-0.10, 0.004, vDir.y)', 'step(vDir.y, 0.0) * 0.999']],
  // kill the terrain rim: plain fully hazed? paint ridge haze tint magenta at high hz
  ridgeHazeMag: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = mix(col, vec3(1.0,0.0,1.0), clamp(hz, 0.0, 1.0));']],
  // the Lambert base plane (city ground disc) — paint its far magenta via fog? skip
};
for (const [name, pairs] of Object.entries(shots)) {
  let target = null;
  if (name === 'base') { await page.evaluate(() => window.__snap()); }
  else {
    target = name.startsWith('dome') ? 'dome' : 'ridge';
    const r = await page.evaluate(([t, p]) => window.__patch(t, p), [target, pairs]);
    if (r !== 'ok') { console.log(name, r); continue; }
    await page.evaluate(() => window.__snap());
  }
  await page.screenshot({ path: `shots/s78hz2_${name}.png` });
  console.log('shot', name);
  if (target === 'ridge') {
    await page.evaluate(() => { const m = window.__ridge; m.fragmentShader = m.__origFS; m.needsUpdate = true; });
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
