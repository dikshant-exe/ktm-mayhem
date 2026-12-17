// s12 probe 11: explosion + wreck visibility with fixed lighting + state dump.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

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
  // traffic AI drives the target away mid-test (43m in 0.5s in the s12d
  // evidence) — park it so the blast happens where the camera looks
  other.vel = other.vel || { x: 0, z: 0 };
  other.mode = 'parked';
  other.speed = 0;
  window.__other = other;
  g.explosions.explode(other.pos, 1);
  other.takeDamage(999);
});
await page.waitForTimeout(250);
await page.screenshot({ path: 'shots/s12boom_0.25s.png' });
await page.waitForTimeout(250);
await page.screenshot({ path: 'shots/s12boom_0.5s.png' });
const mid = await page.evaluate(() => {
  const g = window.__game;
  const o = window.__other;
  return {
    wrecked: o.wrecked, pos: { x: +o.pos.x.toFixed(1), z: +o.pos.z.toFixed(1) },
    meshVisible: o.mesh.visible, camPos: { x: +g.camera.position.x.toFixed(1), y: +g.camera.position.y.toFixed(1), z: +g.camera.position.z.toFixed(1) },
  };
});
console.log('at0.5s', JSON.stringify(mid));
await page.waitForTimeout(3500);
await page.screenshot({ path: 'shots/s12boom_4s.png' });
const late = await page.evaluate(() => {
  const g = window.__game;
  const o = window.__other;
  // find meshes near the wreck position
  let near = [];
  g.scene.traverse(m => {
    if (m.isMesh && Math.abs(m.position.x - o.pos.x) < 3 && Math.abs(m.position.z - o.pos.z) < 3) {
      near.push({ name: m.name || m.type, vis: m.visible, y: +m.position.y.toFixed(1) });
    }
  });
  return { wrecked: o.wrecked, meshesNear: near.slice(0, 6) };
});
console.log('at4s', JSON.stringify(late));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
