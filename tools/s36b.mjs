// s36b — fixes to the s36 evidence probes:
//  - scorch: s36 called explosions.explode() directly, which is VISUAL only —
//    the car was never damaged (damage flows onDestroy -> takeDamage). Wreck
//    properly this time and judge the husk.
//  - night: wait on rAF frames times out in headless; drive the sim with
//    window.__stepOnce instead (s33 harness note).
//  - wheels: verify the s36 silver-hub respray up close.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4272;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s36b_${name}.png` });
  console.log('shot', name);
}

// ---------- A. wheels with silver hubs ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find(v => !v.wrecked && v.mesh.userData.carName === 'sedan');
    v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, 0.3, 0); v.mode = 'parked';
  });
  await freeze();
  await snap('wheel_front', [2.6, 0.9, 23.2], [0.7, 0.45, 20.6], 35);
  await snap('car_quarter', [4.5, 2.0, 25], [0, 1.0, 20], 40);
  await thaw();
}

// ---------- B. wreck scorch, done right ----------
await load('?time=0.5');
{
  const st = await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find(v => !v.wrecked && v.kind !== 'scooter');
    v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mode = 'parked';
    v.takeDamage(1000);
    return { wrecked: v.wrecked, kind: v.kind };
  });
  console.log('wrecked:', JSON.stringify(st));
  await page.waitForTimeout(1500);
  await freeze();
  await snap('wreck_quarter', [4.5, 2.2, 25], [0, 1.0, 20], 42);
  await snap('wreck_close', [2.5, 1.6, 22.8], [-0.5, 0.9, 20], 40);
  await thaw();
}

// ---------- C. night, via __stepOnce ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
    for (let i = 0; i < 12; i++) window.__stepOnce(1 / 30);
  });
  await freeze();
  await snap('street_night', [2, 1.9, -60], [0, 2.2, 120], 62);
  await snap('plaza_night', [10, 2.5, 5], [-14, 2, 18], 55);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
