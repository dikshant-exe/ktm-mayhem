// s79s: mesh det octave kills — do the serpentine lines die?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SRC = 'src/ridgefield.js';
const ORIG = readFileSync(SRC, 'utf8');
const DET_LINES = `  const det = (vnXL(t, v * 2.4, 200, 4, SEED + 77) - 0.5) * 28.0 * calmAll
            + (vnXL(t, v * 3.6, 250, 2, SEED + 61) - 0.5) * 12.0 * calmAll
            + (vnXL(t, v * 1.05, 92, 2, SEED + 33) - 0.5) * 14.0 * farCalm * (0.30 + 0.70 * calmAll)
            + (vnXL(t, v * 6.2, 320, 3, SEED + 45) - 0.5) * 5.0 * calmAll;
  h += det * inBand;`;
const VAR = [
  { name: 'base' },
  { name: 'nodetmesh', from: DET_LINES, to: ';' },
  { name: 'no92', from: `+ (vnXL(t, v * 1.05, 92, 2, SEED + 33) - 0.5) * 14.0 * farCalm * (0.30 + 0.70 * calmAll)`, to: '' },
  { name: 'nobroad', from: `h += (vnXL(t, v * 0.96, 17, 1, SEED + 55) - 0.5) * 26.0 * broadCalm * inBand;`, to: ';' },
];
const PORT = 4485;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
for (const v of VAR) {
  if (v.from) {
    if (!ORIG.includes(v.from)) { console.log('PATCH MISS', v.name); continue; }
    writeFileSync(SRC, ORIG.replace(v.from, v.to));
  }
  const build = spawn('npx', ['vite', 'build'], { stdio: 'pipe', cwd: process.cwd() });
  await new Promise(r => build.on('exit', r));
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(40);
    g.renderer.render = real;
  });
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 220, -500);
    cam.lookAt(0, 260, -950);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.renderer.render(g.scene, cam);
  });
  await page.screenshot({ path: `shots/s79s_${v.name}.png` });
  console.log(v.name, errors[0] || ''); errors.length = 0;
}
writeFileSync(SRC, ORIG);
console.log('DONE (restored)');
await browser.close(); server.kill(); process.exit(0);
