// s27 dart check 2: wait for the chase camera to settle, project the dart
// to screen space, then shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4274', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4274/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -100);
  const m = g.missions;
  m.pickupPos = { x: 0, z: -40 };
  m.pickup.position.set(0, 0, -40);
  m.state = 'toPickup';
  m.target = m.pickupPos;
  m.arrow.visible = true;
});
await page.waitForTimeout(3500); // let the chase camera lerp in
const info = await page.evaluate(() => {
  const g = window.__game;
  const a = g.missions.arrow;
  const box = new g.THREE.Box3().setFromObject(a);
  const size = box.getSize(new g.THREE.Vector3());
  const cam = g.camera.position;
  const d = Math.hypot(cam.x - a.position.x, cam.y - a.position.y, cam.z - a.position.z);
  const v = a.position.clone().project(g.camera);
  return { size: size.toArray().map(n => +n.toFixed(2)), scale: +a.scale.x.toFixed(2),
    camDist: +d.toFixed(1), ndc: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] };
});
console.log('dart', JSON.stringify(info));
await page.screenshot({ path: 'shots/s27v_dart2_foot.png' });
console.log('shot dart2_foot');

// night dart (emissive dial)
await page.evaluate(() => { window.__game.dayNight.time = 0.95; });
await page.waitForTimeout(2000);
await page.evaluate(() => { window.__setPaused(true); });
await page.screenshot({ path: 'shots/s27v_dart2_night.png' });
console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(errors.length ? 1 : 0);
