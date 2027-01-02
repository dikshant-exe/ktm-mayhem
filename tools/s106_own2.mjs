// s106 own2: the rays survived hide=ridge AND hide=city — attribute them
// layer by layer. Layers: dome, ridgeField (includes the r296-1150 plain),
// far ground meshes (annulus/plain/macro/outer — bounding centre >300 from
// origin), city (rest). Render the ring_aerial pose per combination and
// crop the wedge + fringe regions.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4513;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
// one boot; toggle layers in-page per shot (raw renderer, fixed cam)
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  // census: name the big far meshes once
  window.__census = [];
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingSphere();
    const c = o.geometry.boundingSphere.center;
    const d = Math.hypot(c.x + o.position.x, c.z + o.position.z);
    if (d > 250 || o.name) window.__census.push(`${o.name || '<anon>'} d=${d | 0} geo=${o.geometry.type} ${(o.geometry.boundingSphere.radius | 0)}m vis=${o.visible}`);
  });
  window.__census = window.__census.slice(0, 60);
});
console.log((await page.evaluate(() => window.__census.join('\n'))));
const MODES = ['base', 'nodome', 'norough', 'nofar', 'onlycity', 'noridge'];
for (const mode of MODES) {
  await page.evaluate((mode) => {
    const g = window.__game;
    const dome = g.sky.dome;
    const ridge = g.scene.getObjectByName('ridgeField');
    // restore
    dome.visible = true; ridge.visible = true;
    g.scene.traverse(o => { if (o.isMesh && o.__s106restore !== undefined) o.visible = o.__s106restore; });
    g.scene.traverse(o => { if (o.isMesh) o.__s106restore = o.visible; });
    const farOff = () => g.scene.traverse(o => {
      if (!o.isMesh || o === ridge) return;
      o.geometry.computeBoundingSphere();
      const c = o.geometry.boundingSphere.center;
      const d = Math.hypot(c.x + o.position.x, c.z + o.position.z);
      if (d > 300) o.visible = false;
    });
    if (mode === 'nodome') dome.visible = false;
    if (mode === 'norough') { dome.visible = false; ridge.visible = false; }
    if (mode === 'nofar') farOff();
    if (mode === 'onlycity') { dome.visible = false; ridge.visible = false; }
    if (mode === 'noridge') ridge.visible = false;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(10);
    g.renderer.render = real;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(170, 260, 170);
    cam.lookAt(200, 0, 200);
    const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const farT = smooth(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = smooth(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, mode);
  await page.screenshot({ path: `shots/s106b_${mode}.png` });
  console.log('shot', mode, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
