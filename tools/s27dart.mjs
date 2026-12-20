// s27 dart check: the guide dart at honest chase-camera distance, on foot
// and driving, day + night (night emissive dial 0.08+night*1.1).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4273', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4273/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);

const dart = await page.evaluate(() => {
  const g = window.__game;
  // put the player on an open road, target far ahead so the dart is mid-size
  g.player.pos.set(0, 0, -100);
  const m = g.missions;
  m.pickupPos = { x: 0, z: -40 };
  m.pickup.position.set(0, 0, -40);
  m.state = 'toPickup';
  m.target = m.pickupPos;
  m.arrow.visible = true;
  return true;
});
await page.waitForTimeout(600);
const info = await page.evaluate(() => {
  const a = window.__game.missions.arrow;
  const box = new window.__game.THREE.Box3().setFromObject(a);
  const size = box.getSize(new window.__game.THREE.Vector3());
  const cam = window.__game.camera.position;
  return { size: size.toArray().map(n => +n.toFixed(2)), scale: +a.scale.x.toFixed(2),
    camDist: +Math.hypot(cam.x - a.position.x, cam.y - a.position.y, cam.z - a.position.z).toFixed(1) };
});
console.log('dart', JSON.stringify(info));
await page.screenshot({ path: 'shots/s27v_dart_foot.png' });
console.log('shot dart_foot');

// driving chase view
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/s27v_dart_drive.png' });
console.log('shot dart_drive');

// night
await page.evaluate(() => { window.__setPaused(true); window.__game.dayNight.forceNight && window.__game.dayNight.forceNight(); });
console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(errors.length ? 1 : 0);
