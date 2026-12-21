// s39: ambulance rear-door harlequin A/B — raw GLB vs cloneCar(paint only)
// vs full game build (merge+paint). Plus per-triangle UV spans of the doors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4293;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

const info = await page.evaluate(async () => {
  const g = window.__game, T = window.THREE;
  const out = { logs: [] };
  // full in-game build: force the random pick
  let full = null;
  for (let t = 0; t < 200 && !full; t++) {
    const v = new g.vehicles.vehicles[0].constructor('micro', 'parked');
    if (v.mesh.userData.carName === 'ambulance') full = v.mesh;
    else full = null;
    if (!full) { v.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
  }
  // paint-only build
  const painted = g.assets.cloneCar('ambulance', 5.8, 0xe8e6e0).scene;
  // per-tri uv spans of door-right (raw)
  const dr = painted.getObjectByName('door-right');
  if (dr) {
    const uv = dr.geometry.attributes.uv, idx = dr.geometry.index;
    const n = idx ? idx.count / 3 : uv.count / 3;
    for (let f = 0; f < n; f++) {
      const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
      const us = [uv.getX(a), uv.getX(b), uv.getX(c)], vs = [uv.getY(a), uv.getY(b), uv.getY(c)];
      out.logs.push(`tri${f} u[${Math.min(...us).toFixed(2)},${Math.max(...us).toFixed(2)}] v[${Math.min(...vs).toFixed(2)},${Math.max(...vs).toFixed(2)}]`);
    }
  }
  const row = new T.Group();
  const place = (obj, x, label) => {
    if (!obj) { out.logs.push(label + ': MISSING'); return; }
    const box = new T.Box3().setFromObject(obj);
    const size = box.getSize(new T.Vector3());
    obj.position.set(x - box.min.x, -box.min.y, 0);
    row.add(obj);
    out.logs.push(label + ' size ' + size.toArray().map(n => n.toFixed(2)).join(','));
  };
  place(painted, 0, 'painted');
  place(full, 8, 'full');
  
  row.position.set(150, 60, 0);
  g.scene.add(row);
  row.updateMatrixWorld(true);
  const cam = new T.PerspectiveCamera(40, 16 / 9, 0.3, 4000);
  cam.position.set(158, 62.0, -11);
  cam.lookAt(158, 61.3, 0);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
  window.__row = row;
  return out;
});
console.log(info.logs.join('\n'));
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/s39_amb_ab.png' });
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
