// s79g: fast band bisect — suspects only (transparent / no-depthWrite /
// sprites / additive), in-page canvas readback for the band region.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4493;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.renderer.render = real;
});
// suspects: collect objects whose material is transparent or additive or sprite
const suspects = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse((o) => {
    if (o.isSprite || o.isPoints) { out.push({ path: o.name || o.uuid, kind: o.isSprite ? 'sprite' : 'points' }); return; }
    if (!o.isMesh && !o.isLine && !o.isPoints) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.transparent || (m.blending !== undefined && m.blending !== 0) || m.depthWrite === false) {
        out.push({ path: o.name || o.uuid, kind: 'mat', blend: m.blending, opacity: m.opacity });
        break;
      }
    }
  });
  // dedupe by path
  const seen = new Set();
  return out.filter((s) => (seen.has(s.path) ? false : (seen.add(s.path), true)));
});
console.log('suspects:', suspects.length, JSON.stringify(suspects.slice(0, 40), null, 0));
await page.evaluate((s) => { window.__suspects = s; }, suspects);

await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(0, 1.7, -225);
  cam.lookAt(0, 40, -700);
  window.__cam = cam;
  // band metric via canvas: draw the WebGL canvas into 2d canvas, mean rows 455-525
  window.__band = () => {
    const c = document.querySelector('canvas');
    const t = document.createElement('canvas');
    t.width = 1280; t.height = 720;
    const x = t.getContext('2d');
    x.drawImage(c, 0, 0);
    const d = x.getImageData(150, 455, 980, 70).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 16) s += d[i] + d[i + 1] + d[i + 2];
    return s / (d.length / 16) / 3;
  };
});
const base = await page.evaluate(() => { const g = window.__game; g.renderer.render(g.scene, window.__cam); return window.__band(); });
console.log('baseline', base.toFixed(2));
for (let i = 0; i < suspects.length; i++) {
  const st = await page.evaluate((i) => {
    const g = window.__game;
    let target = null;
    g.scene.traverse((o) => { if ((o.name || o.uuid) === window.__suspects[i].path) target = o; });
    if (!target) return 'missing';
    target.visible = false;
    const g2 = window.__game;
    g2.renderer.render(g2.scene, window.__cam);
    const m = window.__band();
    target.visible = true;
    return m;
  }, i).catch((e) => 'err:' + e.message.slice(0, 80));
  console.log(`${suspects[i].kind} ${suspects[i].path.slice(0, 24)}: ${typeof st === 'number' ? st.toFixed(2) + ' Δ' + (st - base).toFixed(2) : st}`);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
