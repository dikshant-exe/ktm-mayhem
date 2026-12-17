// s12 probe 2: what surface is under the camera at noon, and how bright is the
// actual rendered frame there? Raycast down, dump material, read back pixels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
});
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const g = window.__game;
  const THREE = g.scene.constructor; // not needed; use global THREE
  const T = window.THREE;
  const ray = new (g.scene.position.constructor)(0, 0, 0); // dummy
  // Raycast straight down from above the road
  const dir = g.camera.getWorldDirection(new (g.camera.position.constructor)());
  return { dir: { x: dir.x, y: dir.y, z: dir.z } };
});
console.log('camdir', JSON.stringify(info));
const dump = await page.evaluate(() => {
  const g = window.__game;
  const T = window.THREE;
  if (!T) return 'no global THREE';
  const rc = new T.Raycaster();
  const out = [];
  rc.set(new T.Vector3(0, 40, -46), new T.Vector3(0, -1, 0));
  const meshes = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.matrixWorld) meshes.push(o);
  });
  const hits = rc.intersectObjects(meshes, false);
  for (const h of hits.slice(0, 6)) {
    const m = h.object.material;
    const mm = Array.isArray(m) ? m[0] : m;
    out.push({
      name: h.object.name || h.object.type, dist: +h.distance.toFixed(1),
      matType: mm.type, color: '#' + mm.color.getHexString(),
      map: mm.map ? 'tex' : null, vertexColors: !!mm.vertexColors,
      transparent: mm.transparent, opacity: mm.opacity,
      renderOrder: h.object.renderOrder,
      pos: { x: +h.object.position.x.toFixed(1), y: +h.object.position.y.toFixed(1), z: +h.object.position.z.toFixed(1) },
    });
  }
  return out;
});
console.log('SURFACE:', JSON.stringify(dump));
// pixel luminance: sample the SCREENSHOT png (webgl canvas readback is blank)
const b64 = readFileSync('shots/s12a_onfoot.png').toString('base64');
const px = await page.evaluate(async (b) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + b;
  await img.decode();
  const tmp = document.createElement('canvas');
  tmp.width = img.width; tmp.height = img.height;
  const ctx = tmp.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const W = img.width, H = img.height;
  const d = ctx.getImageData(0, 0, W, H).data;
  const rect = (x0, y0, x1, y1) => {
    let s = 0, n = 0, rs = 0, gs = 0, bs = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = (y * W + x) * 4;
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++;
    }
    return { l: (s / n).toFixed(1), rgb: [rs / n, gs / n, bs / n].map(v => Math.round(v)) };
  };
  return {
    roadCenter: rect(W * 0.4, H * 0.75, W * 0.6, H * 0.95),
    leftFacade: rect(0, H * 0.3, W * 0.15, H * 0.5),
    sky: rect(W * 0.4, 0, W * 0.6, H * 0.06),
  };
}, b64);
console.log('PIXELS s12a:', JSON.stringify(px));
await browser.close(); server.kill(); process.exit(0);
