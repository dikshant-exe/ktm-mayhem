// s27 dart check 3: settled camera, goal 90° off the view axis — the case
// where the dart is the ONLY wayfinder. Also a 45° case.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4276', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4276/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

async function scene(name, tpos) {
  await page.evaluate((tp) => {
    const g = window.__game;
    g.player.placeAt(new g.THREE.Vector3(0, 0, -60), Math.PI); // face -z, snap camera reset
    const m = g.missions;
    m.pickupPos = tp;
    m.pickup.position.set(tp.x, 0, tp.z);
    m.state = 'toPickup';
    m.target = m.pickupPos;
    m.arrow.visible = true;
  }, tpos);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const g = window.__game;
    const a = g.missions.arrow;
    const cam = g.camera.position;
    return { camDist: +Math.hypot(cam.x - a.position.x, cam.y - a.position.y, cam.z - a.position.z).toFixed(1),
      scale: +a.scale.x.toFixed(2) };
  });
  console.log(name, JSON.stringify(info));
  await page.waitForTimeout(300);
  await page.screenshot({ timeout: 180000, path: `shots/s27v_dart3_${name}.png` });
  console.log('shot', name);
}
await scene('side90', { x: 30, z: -60 });
await scene('front45', { x: 18, z: -78 });
console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(errors.length ? 1 : 0);
