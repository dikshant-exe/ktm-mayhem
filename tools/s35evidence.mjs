// s35 fresh-eyes batch. Targets:
//   A. VEHICLE LINEUP close-up day shots (sedan/taxi/van/police/truck):
//      s34 was mid-investigation of whether windshield/hood/bumper faces
//      sample the right cells of the shared 16x16 car map — never judged
//      as finished shots.
//   B. PLAYER SCOOTER FROM BEHIND: Phase 3 verdict called it "still reads
//      blobby from behind"; no later line claims a fix. Judge as-is.
//   C. REGRESSION: street canyon day + night, wide.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4270;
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
  await page.screenshot({ path: `shots/s35_${name}.png` });
  console.log('shot', name);
}

// ---------- A. vehicle lineup, individual close-ups ----------
await load('?time=0.5');
{
  const picks = await page.evaluate(() => {
    const g = window.__game;
    const want = ['sedan', 'taxi', 'van', 'police', 'truck'];
    const out = [];
    for (const n of want) {
      const v = g.vehicles.vehicles.find(v => (v.mesh.userData.carName === n) && !out.includes(v) && !v.wrecked);
      if (v) out.push(v);
    }
    return out.map((v, i) => {
      v.pos.set(-20 + i * 10, 0, 0);
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, 0.4, 0);
      v.mode = 'parked';
      return { i, n: v.mesh.userData.carName };
    });
  });
  console.log('picks', JSON.stringify(picks));
  await freeze();
  for (const p of picks) {
    const x = -20 + p.i * 10;
    await snap(`car_${p.n}`, [x + 5.5, 2.6, 7], [x, 1.0, 0], 45);
    await snap(`car_${p.n}_rear`, [x - 4.5, 2.4, -6], [x, 1.0, 0], 45);
  }
  await thaw();
}

// ---------- B. player scooter from behind ----------
await load('?time=0.5');
{
  const s = await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.player || g.vehicles.vehicles.find(v => v.kind === 'scooter');
    if (!v) return null;
    v.pos.set(0, 0, 40);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0, 0);
    v.mode = 'parked';
    return { x: v.pos.x, z: v.pos.z };
  });
  console.log('scooter', JSON.stringify(s));
  if (s) {
    await freeze();
    await snap('scooter_rear', [s.x, 2.2, s.z - 6], [s.x, 1.0, s.z], 45);
    await snap('scooter_rear_low', [s.x, 1.2, s.z - 4.2], [s.x, 0.9, s.z], 45);
    await snap('scooter_side', [s.x + 5, 1.6, s.z], [s.x, 0.9, s.z], 45);
    await thaw();
  }
}

// ---------- C. regression: canyons day + night ----------
await load('?time=0.5');
{
  await freeze();
  await snap('canyon_day', [2, 1.9, -60], [0, 2.2, 120], 62);
  await snap('wide_day', [120, 90, -160], [0, 0, 40], 55);
  await thaw();
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
  });
  const n0 = await page.evaluate(() => window.__frameN || 0);
  await page.waitForFunction(n => window.__frameN >= n + 3, n0 + 3, { timeout: 30000 }).catch(() => console.log('frame wait timeout'));
  await freeze();
  await snap('canyon_night', [2, 1.9, -60], [0, 2.2, 120], 62);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
