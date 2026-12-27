// s78: term-kill battery for the giant-face chevron/zigzag read at closeup.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4538;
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
  let found = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) found = m; });
  window.__m = found;
  window.__patchAll = (pairs) => {
    const m = window.__m;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) {
      if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 50);
      fs = fs.split(from).join(to);
    }
    m.fragmentShader = fs; m.needsUpdate = true;
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 220, -500); g.camera.lookAt(0, 260, -950);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const K = {
  couloir: [['float couloir = smoothstep(0.40, 0.52, rib)', 'float couloir = 0.0 * smoothstep(0.40, 0.52, rib)']],
  patch: [['float patchK = mix(0.55, 1.0, smoothstep(0.30, 0.60, snowPatch));', 'float patchK = 1.0;']],
  scour: [['float scourK = smoothstep(0.55, 0.70, scour)', 'float scourK = 0.0 * smoothstep(0.55, 0.70, scour)']],
  detrelief: [['float detGate = steep * (1.0 - far2 * 0.78)', 'float detGate = 0.0 * steep']],
  snowrelief: [['float snowGate = snowK * (1.0 - far2 * 0.55);', 'float snowGate = 0.0;']],
  snowtex: [['float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;']],
  wrapcompress: [['wrap = mix(wrap, 0.52, far2 * 0.26);', '']],
  strata: null,
};
// find strata kill string first
const names = ['couloir', 'patch', 'scour', 'detrelief', 'snowrelief', 'snowtex'];
const allPairs = Object.entries(K).filter(([, v]) => v).flatMap(([, v]) => v);
for (const name of ['ALLKILLED', ...names]) {
  const r = await page.evaluate((pairs) => window.__patchAll(pairs), name === 'ALLKILLED' ? allPairs : K[name]);
  if (r !== 'ok') { console.log(name, r); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s78nt_${name}.png` });
  console.log('shot', name);
  await page.evaluate(() => { const m = window.__m; m.fragmentShader = m.__origFS; m.needsUpdate = true; });
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
