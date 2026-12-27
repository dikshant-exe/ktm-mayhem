// s79v: identify the floating object in the golden-hour edge view.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4483;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
});
// detached camera like the sweep (matched uniforms) + project scene objects
const found = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(-150, 1.7, -180);
  cam.lookAt(-400, 2.2, -600);
  const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
  const camR = Math.hypot(cam.position.x, cam.position.z);
  const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
  u.uHazeBase.value = 235 * (1 - farT);
  g.renderer.render(g.scene, cam);
  const out = [];
  const v = new THREE.Vector3();
  g.scene.traverse((o) => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldPosition(v);
    const d = v.distanceTo(cam.position);
    if (d > 40 || d < 2) return;
    v.project(cam);
    if (v.z > 1) return;
    const sx = (v.x * 0.5 + 0.5) * 1280, sy = (1 - (v.y * 0.5 + 0.5)) * 720;
    if (sx > 420 && sx < 760 && sy > 440 && sy < 620) {
      out.push({ name: o.name || o.type, kind: o.isInstancedMesh ? 'inst' : 'mesh', d: d.toFixed(1), sx: sx.toFixed(0), sy: sy.toFixed(0), y: o.getWorldPosition(new THREE.Vector3()).y.toFixed(2) });
    }
  });
  return out;
});
console.log(JSON.stringify(found, null, 1));
await page.screenshot({ path: 'shots/s79v_golden.png' });
await browser.close(); server.kill(); process.exit(0);
