// s79q: apron drainage battery — kill / soften / widen / straighten.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SRC = 'src/ridgefield.js';
const ORIG = readFileSync(SRC, 'utf8');
const GULLY_LINE = 'const gully = Math.pow(tri, 1.7) * (0.35 + 0.65 * gd * gd) * 16.0 * gullOn * climbK;';
const SPUR_LINE = 'const spur = Math.pow(1 - tri, 2.2) * 4.0 * (0.3 + 0.7 * gd) * gullOn * climbK;';
const GW_LINE = 'const gw = (vnL(t, r / 130, 60, 2, SEED + 555) - 0.5) * 3.2;';
const VAR = [
  { name: 'base' },
  { name: 'kill', from: 'h += (-gully + spur) * apron;', to: ';' },
  { name: 'softwide', from: GULLY_LINE, to: 'const gully = Math.pow(tri, 0.8) * (0.35 + 0.65 * gd * gd) * 9.0 * gullOn * climbK;' },
  { name: 'softwide2', from: GULLY_LINE, to: 'const gully = Math.pow(tri, 0.6) * (0.35 + 0.65 * gd * gd) * 7.0 * gullOn * climbK;' },
  { name: 'straightmeander', from: GW_LINE, to: 'const gw = (vnL(t, r / 130, 60, 2, SEED + 555) - 0.5) * 1.0;' },
  { name: 'soft_straight', from: GULLY_LINE + '\n    const spur = Math.pow(1 - tri, 2.2) * 4.0 * (0.3 + 0.7 * gd) * gullOn * climbK;',
    to: 'const gully = Math.pow(tri, 0.6) * (0.35 + 0.65 * gd * gd) * 7.0 * gullOn * climbK;\n    const spur = Math.pow(1 - tri, 1.0) * 4.0 * (0.3 + 0.7 * gd) * gullOn * climbK;' },
];
const PORT = 4486;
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
const POSES = [
  { name: 'closeup', ex: 0, ey: 220, ez: -500, tx: 0, ty: 260, tz: -950 },
  { name: 'street', ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 40, tz: -700 },
];
for (const v of VAR) {
  if (v.from) {
    if (!ORIG.includes(v.from)) { console.log('PATCH MISS', v.name); continue; }
    writeFileSync(SRC, ORIG.replace(v.from, v.to));
  }
  const build = spawn('npx', ['vite', 'build'], { stdio: 'pipe', cwd: process.cwd() });
  await new Promise(r => build.on('exit', r));
  for (const pose of POSES) {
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
    await page.evaluate((p) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
      cam.position.set(p.ex, p.ey, p.ez);
      cam.lookAt(p.tx, p.ty, p.tz);
      const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
      const camR = Math.hypot(cam.position.x, cam.position.z);
      const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
      const u = g.sky.field.uniforms;
      u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
      u.uHazeBase.value = 235 * (1 - farT);
      g.renderer.render(g.scene, cam);
    }, pose);
    await page.screenshot({ path: `shots/s79q_${v.name}_${pose.name}.png` });
    console.log(v.name, pose.name, errors[0] || ''); errors.length = 0;
  }
}
writeFileSync(SRC, ORIG);
console.log('DONE (restored)');
await browser.close(); server.kill(); process.exit(0);
