// s99: identify the material behind a big night glow slab. Night boot, close
// camera on a lit wall, raycast through each bright slab pixel, dump material
// (map/emissiveMap + repeats + which cache list it lives in).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4502;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4502/?time=0.93', { waitUntil: 'load' });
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
  cam.position.set(-72, 1.6, -110);
  cam.lookAt(-85, 1.6, -140);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
  // sample a grid of pixels; for bright warm ones, raycast through them
  const w = 1280, h = 720;
  const px = new Uint8Array(w * h * 4);
  g.renderer.readRenderTargetPixels ? null : null;
  const ctx = document.createElement('canvas');
  ctx.width = w; ctx.height = h;
  ctx.getContext('2d').drawImage(g.renderer.domElement, 0, 0);
  const data = ctx.getContext('2d').getImageData(0, 0, w, h).data;
  const rc = new g.THREE.Raycaster();
  const seen = [];
  const hits = {};
  for (let y = 40; y < h - 40; y += 24) {
    for (let x = 40; x < w - 40; x += 24) {
      const i = (y * w + x) * 4;
      const r = data[i], gg = data[i + 1], b = data[i + 2];
      // bright warm pixel (glow)
      if (r > 180 && gg > 160 && b < 220 && r + gg + b > 560) {
        const ndc = new g.THREE.Vector2((x / w) * 2 - 1, -(y / h) * 2 + 1);
        rc.setFromCamera(ndc, cam);
        const list = rc.intersectObjects(g.scene.children, true);
        const hit = list.find(h2 => h2.object.isMesh);
        if (!hit) continue;
        const m = Array.isArray(hit.object.material) ? hit.object.material[0] : hit.object.material;
        const key = (m.map ? 'map' : 'nomap') + '|' + (m.emissiveMap ? 'emit' : 'noemit');
        if (!hits[key]) hits[key] = { n: 0, example: null };
        hits[key].n++;
        if (!hits[key].example) {
          const mm = m.map, em = m.emissiveMap;
          hits[key].example = {
            matType: m.type,
            mapRepeat: mm ? [mm.repeat.x, mm.repeat.y] : null,
            emitRepeat: em ? [em.repeat.x, em.repeat.y] : null,
            emissive: m.emissive ? '#' + m.emissive.getHexString() : null,
            emissiveIntensity: m.emissiveIntensity,
            mapIsCanvas: mm ? mm.isCanvasTexture : null,
            sameTexture: mm && em ? mm.image === em.image : null,
            inBuildingMats: g.city.buildingMats.includes(m),
            objName: hit.object.name || '(unnamed)',
            geomSize: (() => { hit.object.geometry.computeBoundingBox(); const bb = hit.object.geometry.boundingBox; return [ +(bb.max.x - bb.min.x).toFixed(1), +(bb.max.y - bb.min.y).toFixed(1) ]; })(),
            dist: +hit.distance.toFixed(1),
          };
        }
      }
    }
  }
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
