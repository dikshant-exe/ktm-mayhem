// s105: strata-only mask (stratK) + 3x-boosted albedo at the mountain camera.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4514;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const WHICH = process.env.WHICH || 'strata';
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const st = await page.evaluate((which) => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  const mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) mats.push(m); });
  for (const m of mats) {
    let fs = m.fragmentShader;
    const anchor = 'vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)';
    if (!fs.includes(anchor)) return 'MISS anchor';
    fs = fs.replace(anchor, which === 'strata'
      ? 'gl_FragColor = vec4(vec3(stratK), 1.0); return;\n' + anchor
      : 'gl_FragColor = vec4(alb * 3.0, 1.0); return;\n' + anchor);
    m.fragmentShader = fs; m.needsUpdate = true;
  }
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(0, 1.7, -238);
  cam.lookAt(0, 90, -800);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
  return 'ok';
}, WHICH);
console.log(st, WHICH);
await page.screenshot({ path: `shots/s105_${WHICH}.png` });
await browser.close(); server.kill(); process.exit(0);
