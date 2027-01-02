// s105: constant grey on the ridge material — if steps survive, another
// surface composites over the ridge field.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4523;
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
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const st = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  let n = 0;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) { m.fragmentShader = 'void main(){ gl_FragColor = vec4(0.55, 0.55, 0.55, 1.0); }'; m.needsUpdate = true; n++; } });
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(0, 1.7, -238);
  cam.lookAt(0, 90, -800);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
  return 'mats ' + n;
});
console.log(st);
await page.screenshot({ path: 'shots/s105_flatgrey.png' });
await browser.close(); server.kill(); process.exit(0);
