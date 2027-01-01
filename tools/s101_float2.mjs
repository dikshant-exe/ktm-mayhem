// s101: hide sprites vs huts to own the floating boxes in the 140 aerial.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4507;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message.slice(0, 120)));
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
});
const shoot = async (name, hideFn) => {
  await page.evaluate((hideFn) => {
    const g = window.__game;
    if (hideFn === 'sprites') g.scene.traverse(o => { if (o.isSprite) o.visible = false; });
    if (hideFn === 'huts') g.scene.traverse(o => { if (o.isInstancedMesh && o.count < 100) o.visible = false; });
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(170, 140, 170);
    cam.lookAt(200, 0, 230);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.scene.fog.color.lerp(new (g.scene.fog.color.constructor)(0xded8c8), farT * 0.82);
    g.renderer.render(g.scene, cam);
  }, hideFn);
  await page.screenshot({ path: `shots/s101g_${name}.png` });
  console.log('shot', name);
};
await shoot('base', 'none');
await shoot('nosprites', 'sprites');
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
