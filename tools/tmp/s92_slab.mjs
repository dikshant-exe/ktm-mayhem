// s92b: full ident of the south-pose beige slab crossing road x=-44 at z~54:
// geometry bbox, world pos, map canvas dump, scene-graph parents.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
  window.__fogDefault = { near: g.scene.fog.near, far: g.scene.fog.far };
});
await page.evaluate(() => window.__pumpHidden(30));
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: -44, y: 0, z: 46 }, 0);
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 10.5 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__pump(2);
});
await page.screenshot({ path: 'shots/s92_slab.png', timeout: 45000 });

// rays through the slab: left edge, center, right edge
const ident = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster(); ray.far = 120;
  const out = [];
  for (const [px, py] of [[610, 300], [700, 300], [820, 300], [700, 350], [700, 260]]) {
    const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
    ray.setFromCamera(ndc, g.camera);
    const all = ray.intersectObjects(g.scene.children, true).filter(x => x.object.isMesh);
    for (const h of all.slice(0, 2)) {
      const m = h.object.material;
      const geo = h.object.geometry;
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const wp = h.object.getWorldPosition(new g.THREE.Vector3());
      out.push({
        px, py, d: +h.distance.toFixed(1),
        name: h.object.name || '(unnamed)',
        type: h.object.type, count: h.object.count ?? 1, instId: h.instanceId ?? null,
        mat: m.type + (m.blending === 2 ? ' ADD' : '') + ' col=' + (m.color ? m.color.getHexString() : '?') +
          (m.map ? ' mapW=' + (m.map.image ? m.map.image.width : 'null') : ''),
        worldPos: { x: +wp.x.toFixed(1), y: +wp.y.toFixed(1), z: +wp.z.toFixed(1) },
        bbMin: { x: +bb.min.x.toFixed(1), y: +bb.min.y.toFixed(1), z: +bb.min.z.toFixed(1) },
        bbMax: { x: +bb.max.x.toFixed(1), y: +bb.max.y.toFixed(1), z: +bb.max.z.toFixed(1) },
        hit: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(1), z: +h.point.z.toFixed(1) },
        chain: (() => { const c = []; let o = h.object; while (o && c.length < 5) { c.push((o.name || o.type) + (o.count ? '#' + o.count : '')); o = o.parent; } return c.join(' < '); })(),
      });
      if (m.map && m.map.image && m.map.image.width) {
        const img = m.map.image;
        const cv = document.createElement('canvas');
        cv.width = img.width; cv.height = img.height;
        cv.getContext('2d').drawImage(img, 0, 0);
        out[out.length - 1].mapData = cv.toDataURL('image/png').length; // size only
      }
    }
    out.push({ px, py, sep: '---' });
  }
  return out;
}).catch(e => { errors.push('ident: ' + e.message); return null; });
console.log(JSON.stringify(ident, null, 1));

// also: dump the actual map canvas of the first Lambert hit for viewing
const mapPng = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster(); ray.far = 120;
  const ndc = new g.THREE.Vector2(700 / 1280 * 2 - 1, -(300 / 720 * 2 - 1));
  ray.setFromCamera(ndc, g.camera);
  const all = ray.intersectObjects(g.scene.children, true).filter(x => x.object.isMesh && x.object.material.isMeshLambertMaterial);
  if (!all.length) return null;
  const m = all[0].object.material;
  if (!m.map || !m.map.image) return null;
  const img = m.map.image;
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  cv.getContext('2d').drawImage(img, 0, 0);
  return cv.toDataURL('image/png');
}).catch(e => { errors.push('map: ' + e.message); return null; });
if (mapPng) {
  const b64 = mapPng.split(',')[1];
  writeFileSync('shots/s92_slab_map.png', Buffer.from(b64, 'base64'));
  console.log('MAP dumped: shots/s92_slab_map.png');
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
