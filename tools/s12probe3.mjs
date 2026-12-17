// s12 probe 3: reproduce s12d exactly; at screenshot moment dump camera pose,
// halo matrixWorld, shock ring state, fireball bounds — find what draws the
// giant fat gold ring.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  g.explosions.explode(other.pos, 1);
});
await page.waitForTimeout(600);
const dump = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera;
  const ring = g.races.ring;
  const halo = g.races.halo;
  const wp = new (ring.position.constructor)(0, 0, 0);
  halo.getWorldPosition(wp);
  // decompose world scale of halo
  const s = new (ring.position.constructor)(1, 1, 1);
  const q = new (ring.position.constructor)(0, 0, 0);
  // use matrixWorld elements directly
  const m = halo.matrixWorld.elements;
  const sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  // shock rings alive
  const shocks = [];
  g.explosions.active.forEach(e => {
    if (e.mesh && e.mesh.geometry && e.mesh.geometry.type === 'TorusGeometry') {
      const p = e.mesh.getWorldPosition(new (ring.position.constructor)(0,0,0));
      shocks.push({ scale: +e.mesh.scale.x.toFixed(2), at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], opacity: +e.mesh.material.opacity.toFixed(2) });
    }
  });
  // fireball bounds
  let fire = null;
  g.explosions.active.forEach(e => {
    if (e.points) {
      e.points.geometry.computeBoundingSphere();
      const p = e.points.geometry.boundingSphere.center, r = e.points.geometry.boundingSphere.radius;
      fire = { center: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], r: +r.toFixed(1) };
    }
  });
  return {
    camPos: [+cam.position.x.toFixed(1), +cam.position.y.toFixed(1), +cam.position.z.toFixed(1)],
    playerPos: [+(g.state.vehicle ? g.state.vehicle.pos.x : -1).toFixed(1), +(g.state.vehicle ? g.state.vehicle.pos.z : -1).toFixed(1)],
    haloWorld: [+wp.x.toFixed(1), +wp.y.toFixed(2), +wp.z.toFixed(1)],
    haloScale: [+sx.toFixed(2), +sy.toFixed(2), +sz.toFixed(2)],
    haloVisible: halo.visible && ring.visible,
    shocks, fire,
  };
});
console.log(JSON.stringify(dump, null, 1));
await page.screenshot({ path: 'shots/s12probe3.png' });
await browser.close(); server.kill(); process.exit(0);
