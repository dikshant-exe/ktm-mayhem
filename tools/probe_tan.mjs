// Snap the camera to the follow pose manually, then identify tan pixels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/?time=10.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(3000);
const out = await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -60 }, 0);
  g.dayNight.time = 10.5;
  // hard-place the camera as the follow would after convergence: boom behind
  const f = g.focus();
  const fwd = new THREE.Vector3(Math.sin(f.heading ?? f.rotation ?? 0), 0, Math.cos(f.heading ?? f.rotation ?? 0));
  const camPos = f.pos.clone().addScaledVector(fwd, -9).add(new THREE.Vector3(0, 4.5, 0));
  g.camera.position.copy(camPos);
  g.camera.lookAt(f.pos.clone().add(new THREE.Vector3(0, 1.2, 0)));
  const renderer = g.renderer;
  renderer.render(g.scene, g.camera);
  const W = 1280, H = 720;
  const snap = document.createElement('canvas'); snap.width = W; snap.height = H;
  const sctx = snap.getContext('2d');
  sctx.drawImage(renderer.domElement, 0, 0, W, H);
  const px = sctx.getImageData(0, 0, W, H).data;
  const tanPts = [];
  for (let y = H * 0.5; y < H; y += 12) {
    for (let x = W * 0.55; x < W; x += 12) {
      const i = ((y | 0) * W + (x | 0)) * 4;
      const r = px[i], gg = px[i + 1], b = px[i + 2];
      if (r > 165 && r - b > 45 && r >= gg && gg >= b) tanPts.push([x | 0, y | 0]);
    }
  }
  const rc = new THREE.Raycaster();
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) meshes.push(o); });
  const seen = {};
  const res = [];
  for (const [x, y] of tanPts) {
    rc.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, -(y / H) * 2 + 1), g.camera);
    const hits = rc.intersectObjects(meshes, false);
    if (!hits.length) { seen['none'] = (seen['none'] || 0) + 1; continue; }
    const h = hits[0], o = h.object;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const key = (m && m.color ? '#' + m.color.getHexString() : '?') + '|' + (m && m.map ? 'map' : 'flat') + '|' + o.geometry.type;
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] <= 3) res.push({
      key, sample: [x, y], dist: +h.distance.toFixed(1),
      p: h.point.toArray().map(v => +v.toFixed(1)),
      mapName: m && m.map ? (m.map.name || (m.map.image && m.map.image.width + 'px')) : null,
    });
  }
  return { cam: g.camera.position.toArray().map(v => +v.toFixed(1)), tanCount: tanPts.length, seen, res, png: snap.toDataURL('image/png') };
});
console.log('cam', out.cam, 'tan px', out.tanCount);
console.log('tally:', JSON.stringify(out.seen, null, 1));
console.log('samples:', JSON.stringify(out.res, null, 1));
await page.setContent(`<img src="${out.png}" style="width:1280px">`);
await page.screenshot({ path: 'shots/tan_frame3.png', clip: { x: 0, y: 0, width: 1280, height: 720 } });
await browser.close(); server.kill(); process.exit(0);
