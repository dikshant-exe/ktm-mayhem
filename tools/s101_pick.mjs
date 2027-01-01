// s101: raycast the floating box at the 140 aerial to own it.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4508;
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
const picks = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 140, 170);
  cam.lookAt(200, 0, 230);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  const out = [];
  for (const [sx, sy] of [[455, 185], [500, 245], [410, 150]]) {
    const ndc = new g.THREE.Vector2((sx / 1280) * 2 - 1, -(sy / 720) * 2 + 1);
    rc.setFromCamera(ndc, cam);
    const hits = rc.intersectObjects(g.scene.children, true)
      .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05);
    const h = hits[0];
    if (!h) { out.push([sx, sy, 'none']); continue; }
    const chain = [];
    let o = h.object;
    for (let i = 0; i < 5 && o; i++) { chain.push(o.type + (o.name ? ':' + o.name : '') + (o.isInstancedMesh ? ':' + o.count : '')); o = o.parent; }
    out.push([sx, sy, chain.join(' < '), h.point.x.toFixed(0), h.point.y.toFixed(1), h.point.z.toFixed(0)]);
  }
  return out;
});
console.log(picks.map(p => p.join(' | ')).join('\n'));
await browser.close(); server.kill(); process.exit(0);
