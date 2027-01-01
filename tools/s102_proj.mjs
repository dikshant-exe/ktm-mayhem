// s102g: project block-centre world coords to screen, raycast those pixels,
// print the FULL hit chain — kill the coordinate ambiguity once and for all.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4534;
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
  const V = new g.THREE.Vector3();
  const rows = [];
  // block centres: between road lines (multiples of 46) — e.g. (23,23),(69,69),(115,115),(161,161)
  for (const [wx, wz] of [[23, 23], [69, 69], [115, 115], [161, 161], [115, 23], [23, 115]]) {
    V.set(wx, 5, wz).project(cam);
    const sx = (V.x * 0.5 + 0.5) * 1280, sy = (-V.y * 0.5 + 0.5) * 720;
    const ndc = new g.THREE.Vector2(V.x, V.y);
    rc.setFromCamera(ndc, cam);
    const chain = rc.intersectObjects(g.scene.children, true)
      .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05)
      .slice(0, 5)
      .map(h => {
        const m = h.object.material;
        const hex = m && m.color ? m.color.getHex().toString(16) : 'shader';
        return `${h.object.userData.cityStatic ? 'city' : h.object.isInstancedMesh ? 'inst' : 'dyn'} ${hex}${m && m.map ? '+map' : ''}${m && m.vertexColors ? '+v' : ''} y=${h.point.y.toFixed(1)} @(${h.point.x.toFixed(0)},${h.point.z.toFixed(0)})`;
      });
    rows.push(`block (${wx},${wz}) px(${sx.toFixed(0)},${sy.toFixed(0)}):\n  ${chain.join('\n  ')}`);
  }
  return rows;
});
console.log(out.join('\n---\n'));
await browser.close(); server.kill(); process.exit(0);
