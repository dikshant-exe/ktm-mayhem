// Collision test: ram the player vehicle into a building, a parked car and a
// cow; verify we stop/bounce (no clipping through AABBs) and errors stay clean.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4178', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4178/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
console.log('entered:', await page.evaluate(() => window.__giveCar()));

// 1) Building wall: face the scooter due west into the block facade at x~-56
await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  v.pos.set(-47, 0, 20);
  v.vel.set(0, 0, 0);
  v.heading = -Math.PI / 2; // dir (sin,cos) = (-1, 0) => west
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(3000);
const wall = await page.evaluate(() => {
  const g = window.__game;
  const p = g.state.vehicle ? g.state.vehicle.pos : g.focus().pos;
  const hit = g.city.obstacles.some(o => Math.abs(p.x - o.x) < o.hw + 0.4 && Math.abs(p.z - o.z) < o.hz + 0.4);
  return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), insideBuilding: hit, speed: g.state.vehicle ? +g.state.vehicle.speed.toFixed(1) : -1 };
});
console.log('wall ram:', JSON.stringify(wall));

// 2) Head-on into a parked car: teleport a parked car 6m ahead of us and ram
await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const other = g.vehicles.vehicles.find(o => o !== v && o.mode !== 'ai') || g.vehicles.vehicles.find(o => o !== v);
  other.mode = 'parked';
  other.pos.set(v.pos.x + Math.sin(v.heading) * 6, 0, v.pos.z + Math.cos(v.heading) * 6);
  window.__other = other;
});
await page.waitForTimeout(1500);
const car = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle, o = window.__other;
  return { mySpeed: +v.speed.toFixed(1), gap: +v.pos.distanceTo(o.pos).toFixed(2), otherMoved: +o.pos.length().toFixed(1), myHealth: v.health };
});
console.log('car ram:', JSON.stringify(car));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
