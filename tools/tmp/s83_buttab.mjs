// A/B the (now-compiling) buttress term: real vs buttK*0, noon giant views
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4601;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const VIEWS = [
  { name: 'street', time: 0.5, ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 'crop', time: 0.5, ex: 30, ey: 55, ez: -430, tx: 0, ty: 130, tz: -800 },
];
for (const [tag, pairs] of [['nobutt', [['buttK * 0.95', 'buttK * 0.0']]], ['real', []]]) {
  for (const s of VIEWS) {
    await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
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
      const mats = [];
      g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) mats.push(m); });
      window.__m = mats[0];
      window.__patch = (pairs) => {
        const m = window.__m;
        if (!m.__origFS) m.__origFS = m.fragmentShader;
        let fs = m.__origFS;
        for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 50); fs = fs.split(from).join(to); }
        m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
      };
    });
    if (pairs.length) { const st = await page.evaluate((p) => window.__patch(p), pairs); if (st !== 'ok') console.log(tag, st); }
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
    }, s);
    await page.screenshot({ path: `shots/s83butt_${tag}_${s.name}.png` });
    console.log('shot', tag, s.name, errors.length ? errors[0] : ''); errors.length = 0;
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
