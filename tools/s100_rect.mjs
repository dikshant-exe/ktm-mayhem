// s100: identify the translucent rectangular sheets in j_dusk_street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4612;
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
await page.goto(`http://localhost:${PORT}/?time=0.72`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  const cam = g.camera;
  cam.position.set(0, 1.7, -8); cam.lookAt(0, 2.0, -80);
  const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
  g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
});
const out = await page.evaluate(() => {
  const g = window.__game;
  const THREE = g.THREE;
  const ray = new THREE.Raycaster();
  // pixels inside the two suspect rectangles: left sheet (~300,400), centre sheet (~850,300)
  const px = [[300, 400], [300, 220], [850, 300], [850, 500], [640, 250]];
  const res = [];
  for (const [X, Y] of px) {
    ray.setFromCamera(new THREE.Vector2((X / 1280) * 2 - 1, -((Y / 720) * 2 - 1)), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true).slice(0, 4).map((h) => {
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      let pp = h.object.parent, chain = [];
      while (pp && chain.length < 4) { chain.push(pp.name || pp.type); pp = pp.parent; }
      return {
        d: +h.distance.toFixed(1),
        name: h.object.name || '(unnamed)',
        type: h.object.type,
        mat: m ? (m.transparent ? 'T ' : '') + (m.map ? 'map ' : '') + (m.color ? '#' + m.color.getHexString() : '?') + (m.opacity != null ? ' op' + m.opacity.toFixed(2) : '') : null,
        chain: chain.join('<'),
        pos: h.point.toArray().map((n) => +n.toFixed(1)),
      };
    });
    res.push({ px: [X, Y], arr });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await page.screenshot({ path: 'shots/s100_rect.png' });
await browser.close(); server.kill(); process.exit(0);
