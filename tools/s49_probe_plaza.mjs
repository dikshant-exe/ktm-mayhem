// s49 probe: what surface is the giant-brick plaza? Raycast down at plaza
// points + phone-spawn area; report mesh name, material, map, repeat.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4313;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const g = window.__game;
  const out = { spawn: g.player.pos.toArray(), roads: g.city.roads?.slice?.(0, 20) };
  const ray = new g.THREE.Raycaster();
  const down = new g.THREE.Vector3(0, -1, 0);
  const pts = [[-69, -69], [-62, -69], [-55, -55], [-69, -46], [0, -10], [0, -30]];
  out.hits = pts.map(([x, z]) => {
    ray.set(new g.THREE.Vector3(x, 50, z), down);
    const list = [];
    g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
    const h = ray.intersectObjects(list, false)[0];
    if (!h) return { x, z, none: true };
    const m = h.object.material;
    const map = m && m.map;
    return {
      x, z, y: +h.point.y.toFixed(2),
      name: h.object.name || '(unnamed)',
      geo: h.object.geometry?.type,
      matType: m?.type,
      color: m?.color ? '#' + m.color.getHexString() : null,
      mapRepeat: map ? [map.repeat.x, map.repeat.y] : null,
      mapSize: map ? [map.image?.width, map.image?.height] : null,
    };
  });
  return out;
});
console.log(JSON.stringify(info, null, 1));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
