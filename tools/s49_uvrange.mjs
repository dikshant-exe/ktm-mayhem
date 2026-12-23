// s49 uvrange: print the plaza box mesh's uv attribute min/max + texture
// transform matrix, to split UV-range bug vs texture-transform bug.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4320;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
const out = await page.evaluate(() => {
  const g = window.__game;
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
  const ray = new g.THREE.Raycaster();
  ray.set(new g.THREE.Vector3(-55, 50, -55), new g.THREE.Vector3(0, -1, 0));
  const h = ray.intersectObjects(list, false)[0];
  const m = h.object;
  const uv = m.geometry.attributes.uv;
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (let i = 0; i < uv.count; i++) {
    u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i));
    v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i));
  }
  const t = m.material.map;
  t.updateMatrix();
  return {
    geo: m.geometry.type,
    uvRange: [u0, u1, v0, v1],
    repeat: [t.repeat.x, t.repeat.y],
    offset: [t.offset.x, t.offset.y],
    rotation: t.rotation,
    matrix: t.matrix.elements.slice(0, 6).map(v => +v.toFixed(3)),
    version: m.geometry.attributes.uv.version,
    drawRange: [m.geometry.drawRange.start, m.geometry.drawRange.count],
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
