// s36 fresh-eyes batch. Targets:
//   A. PEDESTRIAN CLOSE-UPS: rigged people have never been judged as
//      finished close shots (only crowd-width verdicts in street frames).
//   B. WHEEL RIM carry-forward (s35): "wheels read as black donuts up
//      close, hub 0x565b61 barely lighter than the tyre".
//   C. SCORCH carry-forward (s33): wreck bodies are uniformly dusty —
//      judge whether that actually reads wrong in a finished shot.
//   D. REGRESSION: temple plaza, market street, aerial, night street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4271;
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
  await page.screenshot({ path: `shots/s36_${name}.png` });
  console.log('shot', name);
}

// ---------- A. pedestrian close-ups ----------
await load('?time=0.5');
{
  const n = await page.evaluate(() => {
    const g = window.__game;
    const peds = g.peds.peds.slice(0, 3);
    peds.forEach((p, i) => {
      p.pos.set(-6 + i * 6, 0, 30);
      if (p.mesh) { p.mesh.position.set(-6 + i * 6, 0, 30); }
    });
    return peds.length;
  });
  console.log('peds placed', n);
  await freeze();
  for (let i = 0; i < 3; i++) {
    const x = -6 + i * 6;
    await snap(`ped_${i}`, [x + 2.2, 1.7, 32.6], [x, 1.1, 30], 40);
  }
  await snap('ped_trio', [-3, 1.9, 36], [-3, 1.2, 30], 45);
  await thaw();
}

// ---------- B. wheel close-up (rim carry-forward) ----------
await load('?time=0.5');
{
  const x = await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find(v => !v.wrecked && v.mesh.userData.carName === 'sedan');
    if (!v) return null;
    v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, 0.3, 0); v.mode = 'parked';
    return 1;
  });
  if (x) {
    await freeze();
    await snap('wheel_front', [2.6, 0.9, 23.2], [0.7, 0.45, 20.6], 35);
    await snap('car_quarter', [4.5, 2.0, 25], [0, 1.0, 20], 40);
    await thaw();
  }
}

// ---------- C. wreck scorch (carry-forward) ----------
await load('?time=0.5');
{
  const ok = await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find(v => !v.wrecked && v.kind !== 'scooter');
    if (!v) return false;
    v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mode = 'parked';
    g.explosions.explode(v.pos.clone().setY(1), 1.2);
    return true;
  });
  console.log('exploded', ok);
  await page.waitForTimeout(1400);
  await freeze();
  await snap('wreck_scorch', [4.5, 2.2, 25], [0, 1.0, 20], 42);
  await thaw();
}

// ---------- D. regression: plaza, market street, aerial, night ----------
await load('?time=0.5');
{
  await freeze();
  await snap('street_day', [2, 1.9, -60], [0, 2.2, 120], 62);
  await snap('aerial', [120, 90, -160], [0, 0, 40], 55);
  await thaw();
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
  });
  const n0 = await page.evaluate(() => window.__frameN || 0);
  await page.waitForFunction(n => window.__frameN >= n + 3, n0 + 3, { timeout: 30000 }).catch(() => console.log('frame wait timeout'));
  await freeze();
  await snap('street_night', [2, 1.9, -60], [0, 2.2, 120], 62);
  await snap('plaza_night', [10, 2.5, 5], [-14, 2, 18], 55);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
