// s79t: do the lines track the face (geometry) or screen (dome/post)?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4484;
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
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const SHOTS = [
  { name: 'shift0', code: `() => { window.__cam.position.set(0, 220, -500); window.__cam.lookAt(0, 260, -950); }` },
  { name: 'shiftx', code: `() => { window.__cam.position.set(40, 220, -480); window.__cam.lookAt(0, 260, -950); }` },
  { name: 'nodosk', code: `() => { window.__cam.position.set(0, 220, -500); window.__cam.lookAt(0, 260, -950); const g=window.__game; g.scene.traverse(o=>{ if(o.isMesh && o.material && o.material.depthWrite===false && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count>500 && !o.name) o.visible=false; }); }` },
];
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(40);
  g.renderer.render = real;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  window.__cam = cam;
});
for (const s of SHOTS) {
  await page.evaluate((code) => {
    const fn = eval(code);
    fn();
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(window.__cam.position.y, 30, 300);
    const camR = Math.hypot(window.__cam.position.x, window.__cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.renderer.render(g.scene, window.__cam);
  }, s.code);
  await page.screenshot({ path: `shots/s79u_${s.name}.png` });
  console.log('shot', s.name);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
