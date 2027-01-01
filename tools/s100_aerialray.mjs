// s100: identify the aerial void / rim / floating specks at the 520m nadir pose.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4619;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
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
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(20);
  g.renderer.render = real;
  const cam = g.camera;
  cam.position.set(0, 520, 0); cam.lookAt(0, 0, -90);
  const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
  g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
  g.post.composer.render();
  window.__res = (() => {
    const THREE = g.THREE;
    const ray = new THREE.Raycaster();
    ray.far = 30000;
    const px = [[200, 200], [250, 100], [660, 405], [1020, 320], [1120, 150]];
    const out = [];
    for (const [X, Y] of px) {
      ray.setFromCamera(new THREE.Vector2((X / 1280) * 2 - 1, -((Y / 720) * 2 - 1)), g.camera);
      const hits = ray.intersectObjects(g.scene.children, true).slice(0, 2).map((h) => {
        let pp = h.object.parent, chain = [];
        while (pp && chain.length < 3) { chain.push(pp.name || pp.type); pp = pp.parent; }
        return { d: +h.distance.toFixed(0), type: h.object.type, name: h.object.name || '-', chain: chain.join('<'), pos: h.point.toArray().map(n => +n.toFixed(0)) };
      });
      out.push({ px: [X, Y], hits });
    }
    return out;
  })();
});
const res = await page.evaluate(() => window.__res);
console.log(JSON.stringify(res, null, 1));
await browser.close(); server.kill(); process.exit(0);
