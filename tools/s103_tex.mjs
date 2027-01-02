// s103: dump facade + side-wall textures to PNG, and raycast the key
// street frames to learn which material actually owns the flat walls.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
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
mkdirSync('shots/s103tex', { recursive: true });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { const g = window.__game; g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0; });

// 1. dump every distinct building material's map canvas
const dumps = await page.evaluate(() => {
  const out = [];
  const seen = new Set();
  const g = window.__game;
  const walk = (o) => {
    o.traverse(n => {
      if (!n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const m of mats) {
        if (!m.map || !m.map.image || seen.has(m.map.uuid)) continue;
        seen.add(m.map.uuid);
        const img = m.map.image;
        if (img.width < 64) continue;
        try {
          out.push({ uuid: m.map.uuid, w: img.width, h: img.height, name: (n.name || '') + '|' + (m.name || ''), url: img.toDataURL('image/png') });
        } catch (e) { /* cross-origin */ }
      }
    });
  };
  walk(g.scene);
  return out.slice(0, 40);
});
for (const d of dumps) {
  writeFileSync(`shots/s103tex/${d.uuid.slice(0,8)}_${d.w}x${d.h}.png`, Buffer.from(d.url.split(',')[1], 'base64'));
}
console.log('dumped', dumps.length, 'textures');

// 2. raycast the thamel_v and ring_day frames
const poses = [
  { name: 'thamel_v', ex: -42.5, ey: 1.7, ez: -110, tx: -42.5, ty: 2.0, tz: -175 },
  { name: 'ring_day', ex: 143.5, ey: 1.7, ez: 140, tx: 143.5, ty: 2.0, tz: 205 },
  { name: 'crowd', ex: -50, ey: 1.65, ez: -120, tx: -41, ty: 1.4, tz: -140 },
];
for (const p of poses) {
  const hits = await page.evaluate((p) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    const ray = new (g.scene.raycaster || Object.getPrototypeOf(g.scene).constructor)();
    // build a fresh raycaster
    const rc = new (cam.position.constructor.name === 'Vector3' ? Object.getPrototypeOf(g.scene.children[0].position).constructor : Object)(); // noop
    const R = new (Object.getPrototypeOf(g.camera.position).constructor).prototype ? null : null;
    return null;
  }, p).catch(() => null);
  // simpler: do it all in one evaluate with THREE from the game
  const res = await page.evaluate((p) => {
    const g = window.__game;
    const T = g.THREE;
    const cam = new T.PerspectiveCamera(55, 16 / 9, 0.05, 4000);
    cam.position.set(p.ex, p.ey, p.ez);
    cam.lookAt(p.tx, p.ty, p.tz);
    const rc = new T.Raycaster();
    // sample a 5x3 grid of screen points
    const out = [];
    for (let sy = 0.3; sy <= 0.75; sy += 0.22) {
      for (let sx = 0.15; sx <= 0.85; sx += 0.175) {
        rc.setFromCamera({ x: sx * 2 - 1, y: -(sy * 2 - 1) }, cam);
        const hits = rc.intersectObjects(g.scene.children, true).filter(h => (Array.isArray(h.object.material) ? h.object.material[0] : h.object.material)?.opacity > 0.05);
        const h = hits[0];
        if (!h) { out.push({ sx, sy, miss: true }); continue; }
        const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
        out.push({ sx: +sx.toFixed(2), sy: +sy.toFixed(2), name: h.object.name || '(noname)', mat: m.name || m.type, mapUuid: m.map ? m.map.uuid.slice(0, 8) : null, color: m.color ? '#' + m.color.getHexString() : null, d: +h.distance.toFixed(1) });
      }
    }
    return out;
  }, p);
  console.log('POSE', p.name);
  for (const r of res) console.log(' ', JSON.stringify(r));
}
console.log('ERRORS', errors.slice(0, 4));
await browser.close(); server.kill(); process.exit(0);
