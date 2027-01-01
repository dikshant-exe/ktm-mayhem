// s101 pass 2: own the hairy rim at the HIGH pose + a close-up of the rim.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4503;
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
const boot = async () => {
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
};
const render = async (pose, name) => {
  await page.evaluate((s) => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, pose);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, (errors[0] || '').slice(0, 160)); errors.length = 0;
};
await boot();
await page.evaluate(() => {
  const g = window.__game;
  const hidden = [];
  g.scene.traverse(o => {
    let own = null;
    if (o.userData && o.userData.probe) own = o.userData.probe;
    else if (o.isInstancedMesh && !o.userData.probe) own = 'inst:' + (o.count || '?');
    else if (o.material && o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.uHazeK) own = 'ridge';
    if (own) { hidden.push([o, own]); o.userData.__vis = o.visible; }
  });
  window.__layers = hidden;
});
// rim close-up: cam hangs over the floor just past the city corner, aimed at the r~500 boundary
await render({ ex: 260, ey: 300, ez: 260, tx: 390, ty: 0, tz: 390 }, 's101_rimzoom');
const HIGH = { ex: 170, ey: 520, ez: 170, tx: 200, ty: 0, tz: 200 };
for (const hide of ['outer', 'macro', 'inst', 'ridge']) {
  await page.evaluate((hide) => {
    for (const [o, own] of window.__layers) {
      const m = own === hide || (hide === 'inst' && own.startsWith('inst:'));
      o.visible = m ? false : o.userData.__vis;
    }
  }, hide);
  await render(HIGH, `s101_high_no_${hide}`);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
