// s102p: dump the mystery white sheet's vertex positions + material detail.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4550;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 120)));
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
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const out = await page.evaluate(() => {
  let o = null;
  for (const c of window.__game.scene.children) {
    if ((!c.isMesh && !c.isInstancedMesh) || !c.material?.color) continue;
    if (c.material.color.getHexString() !== 'ffffff' || !c.material.map) continue;
    c.geometry.computeBoundingSphere();
    const r = c.geometry.boundingSphere.radius;
    if (r > 150 && r < 300) { o = c; break; }
  }
  if (!o) return 'not found';
  const g = o.geometry;
  const p = g.attributes.position;
  const verts = [];
  for (let i = 0; i < Math.min(18, p.count); i++) verts.push([p.getX(i).toFixed(1), p.getY(i).toFixed(1), p.getZ(i).toFixed(1)].join(','));
  const m = o.material;
  return {
    verts: p.count, indexed: !!g.index,
    sample: verts,
    emissive: m.emissive ? m.emissive.getHexString() : null,
    rough: m.roughness, side: m.side,
    mapSize: [m.map.image.width, m.map.image.height],
    repeat: m.map.repeat.toArray(),
    hasVcol: !!g.attributes.color,
    drawRange: g.drawRange ? g.drawRange : null,
    position: o.position.toArray(),
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
