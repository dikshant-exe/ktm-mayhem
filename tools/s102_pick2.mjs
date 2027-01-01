// s102b: identify the 'dyn ?' + pale +map objects winning the 520 aerial rays.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4524;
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
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 520, 170);
  cam.lookAt(200, 0, 200);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  const chainOf = (o) => { const c = []; let p = o; for (let i = 0; i < 4 && p; i++) { c.push(`${p.type}${p.name ? ':' + p.name : ''}${p.isInstancedMesh ? ':' + p.count : ''}`); p = p.parent; } return c.join(' < '); };
  const targets = { q: 0, pale: 0, map: 0 };
  const res = { q: [], pale: [], map: [] };
  for (let sx = 240; sx < 1050 && (targets.q < 3 || targets.pale < 3 || targets.map < 3); sx += 24) {
    for (let sy = 180; sy < 700; sy += 24) {
      const ndc = new g.THREE.Vector2((sx / 1280) * 2 - 1, -(sy / 720) * 2 + 1);
      rc.setFromCamera(ndc, cam);
      const hits = rc.intersectObjects(g.scene.children, true)
        .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05);
      if (!hits.length) continue;
      const h = hits[0], m = h.object.material;
      const hex = m && m.color ? m.color.getHex() : null;
      if (!m || hex === null) { if (targets.q < 3) { targets.q++; res.q.push([chainOf(h.object), h.point.x.toFixed(0), h.point.y.toFixed(1), h.point.z.toFixed(0), hits.length]); } }
      else if ([0xdacfc0, 0xdcd4c2, 0xd8d4c8].includes(hex)) { if (targets.pale < 3) { targets.pale++; res.pale.push([chainOf(h.object), h.point.x.toFixed(0), h.point.y.toFixed(1), h.point.z.toFixed(0), hex.toString(16), hits.length]); } }
      else if (hex === 0xffffff && m.map && targets.map < 3) { if (targets.map < 3) { targets.map++; res.map.push([chainOf(h.object), h.point.x.toFixed(0), h.point.y.toFixed(1), h.point.z.toFixed(0), hits.length]); } }
    }
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
