// s79: term-kill battery for the s79_mtn view — green foothill "drape"
// streaks + the pale horizontal band at the range base.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4540;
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
      if (!fs.includes(from)) return 'MISS: ' + from.slice(0, 60);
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
  nofield: [['if (fieldK > 0.02) {', 'if (false) {']],
  nogul: [['alb *= 1.0 - gulK * 0.15;', '']],
  nostrat: [['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.55);', '']],
  nopat: [['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', '']],
  nodet: [['float detGate = steep * (1.0 - far2 * 0.78)', 'float detGate = 0.0 * steep']],
  nobasehaze: [['hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', 'hz *= 1.0;']],
  nofar2: [['wrap = mix(wrap, 0.52, far2 * 0.26);', '']],
  noflat: [['col = col * (1.0 + 0.45 * col) / (1.0 + col);', '']],
};
const names = ['nofield', 'nogul', 'nostrat', 'nopat', 'nodet', 'nobasehaze', 'nofar2', 'noflat'];
for (const name of ['CUR', ...names]) {
  if (name !== 'CUR') {
    const r = await page.evaluate((pairs) => window.__patchAll(pairs), K[name]);
    if (r !== 'ok') { console.log(name, r); continue; }
  }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s79nt_${name}.png` });
  console.log('shot', name);
  if (name !== 'CUR') await page.evaluate(() => { const m = window.__m; m.fragmentShader = m.__origFS; m.needsUpdate = true; });
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
