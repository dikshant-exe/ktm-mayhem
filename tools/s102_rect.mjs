// s102f: dense raycast over ONE white rectangle to name its geometry.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4532;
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
const res = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 520, 170);
  cam.lookAt(200, 0, 200);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  const hist = new Map();
  const rows = [];
  for (let sx = 560; sx <= 640; sx += 8) {
    for (let sy = 370; sy <= 430; sy += 8) {
      const ndc = new g.THREE.Vector2((sx / 1280) * 2 - 1, -(sy / 720) * 2 + 1);
      rc.setFromCamera(ndc, cam);
      const hs = rc.intersectObjects(g.scene.children, true)
        .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05);
      if (!hs.length) { hist.set('none', (hist.get('none') || 0) + 1); continue; }
      const h = hs[0], m = h.object.material;
      const hex = m && m.color ? m.color.getHex().toString(16) : 'shader';
      const key = `${h.object.userData.cityStatic ? 'city' : 'dyn'} ${hex}${m && m.map ? '+map' : ''}${m && m.vertexColors ? '+vcol' : ''} y=${h.point.y.toFixed(1)}`;
      hist.set(key, (hist.get(key) || 0) + 1);
      if (rows.length < 6) rows.push(`(${sx},${sy}) -> ${key} @${h.point.x.toFixed(0)},${h.point.z.toFixed(0)} n=${hs.length}`);
    }
  }
  return { hist: [...hist.entries()].sort((a, b) => b[1] - a[1]), rows };
});
console.log(res.rows.join('\n'));
console.log([...res.hist.entries()].map(h => h.join(' x')).join('\n'));
await browser.close(); server.kill(); process.exit(0);
