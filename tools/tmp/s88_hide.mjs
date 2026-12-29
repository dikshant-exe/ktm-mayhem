// s88: split the frame — render (a) ridge-only, (b) everything-but-ridge,
// through the composer at the aerial cam. Tells us which mesh owns the cream.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4669;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
await page.addInitScript(() => {
  let tt = 0;
  performance.now = () => { tt += 16.7; return tt; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(tt); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__setpose = () => {
    const g = window.__game;
    window.__setPaused(false);
    g.dayNight.time = 0.5;
    window.__pump(8);
    window.__setPaused(true);
  };
  window.__snapHide = (mode) => {
    const g = window.__game;
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 520; u.uHazeBase.value = 30;
    g.scene.fog.near = 70; g.scene.fog.far = 1670;
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    if (mode === 'ridgeonly') {
      if (!window.__hid) { window.__hid = []; g.scene.traverse(o => { if (o !== g.sky.field.mesh && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) window.__hid.push(o); }); }
      for (const o of window.__hid) o.__wasVis = o.visible, o.visible = false;
      g.sky.field.mesh.visible = true;
    } else {
      g.sky.field.mesh.visible = false;
      for (const o of (window.__hid || [])) o.visible = true;
    }
    g.post.composer.render();
    if (mode === 'ridgeonly') { for (const o of (window.__hid || [])) o.visible = true; g.sky.field.mesh.visible = true; }
    else g.sky.field.mesh.visible = true;
  };
});
await page.evaluate(() => window.__setpose());
for (const mode of ['ridgeonly', 'noridge']) {
  await page.evaluate((m) => window.__snapHide(m), mode);
  await page.screenshot({ path: `shots/s88hide_${mode}.png` });
  console.log('shot', mode, errors[0] || ''); errors.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
