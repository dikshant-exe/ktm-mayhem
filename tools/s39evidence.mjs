// s39 fresh-eyes sweep. Targets:
//   A. CARRY-FORWARD MACROS judged as themselves: taxi topper (was a
//      featureless black slab), garbage-truck loader arms head-on (antennae
//      tell), ambulance rear doors (near-black wall).
//   B. FRESH WORLD SURVEY — the district as a player sees it: street canyon
//      day, plaza wide, market stall close, night sign street, drive POV,
//      aerial over Thamel. Judge the "looks like toys" claim on today's
//      build, not on memory.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4291;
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
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__stepOnce(1 / 30); }, n);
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
  await page.screenshot({ path: `shots/s39_${name}.png` });
  console.log('shot', name);
}
const spawnClean = (names) => page.evaluate((names) => {
  const g = window.__game;
  const out = [];
  let z = 0;
  for (const [name, kind] of names) {
    let found = null;
    for (let t = 0; t < 90 && !found; t++) {
      const veh = new (g.vehicles.vehicles[0].constructor)(kind, 'parked');
      if (veh.mesh.userData.carName === name && !veh.wrecked) found = veh;
      else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (!found) { out.push({ name, miss: true }); continue; }
    g.vehicles.add(found);
    found.pos.set(0, 0, z);
    found.mesh.position.copy(found.pos);
    found.mesh.rotation.set(0, 0.4, 0);
    found.mode = 'parked';
    out.push({ name, z });
    z -= 14;
  }
  for (const v of g.vehicles.vehicles) {
    if (out.some(o => Math.abs(v.pos.z - o.z) < 0.5) || v.kind === 'scooter') continue;
    if (Math.abs(v.pos.x) < 45 && Math.abs(v.pos.z) < 90) { v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos); }
  }
  return out;
}, names);

// ---------- A. carry-forward macros ----------
await load('?time=0.5');
{
  const picks = await spawnClean([['taxi', 'car'], ['garbage-truck', 'micro'], ['ambulance', 'micro']]);
  console.log('picks', JSON.stringify(picks));
  await freeze();
  // taxi at z=0, garbage-truck z=-14, ambulance z=-28
  await snap('taxi_topper_macro', [1.6, 2.9, 1.8], [0, 2.35, 0], 38);
  await snap('taxi_topper_side', [3.4, 2.7, 0.2], [0, 2.3, 0], 36);
  await snap('garbage_front', [1.6, 1.5, -9.2], [0, 1.0, -14], 42);
  await snap('garbage_front_far', [2.6, 1.8, -5.5], [0, 1.0, -14], 46);
  await snap('ambulance_rear', [1.6, 1.6, -32.5], [0, 1.2, -28], 44);
  await thaw();
}

// ---------- B. fresh world survey ----------
await load('?time=0.5');
{
  await freeze();
  // street canyon: down the main road from the plaza edge
  await snap('canyon_day', [2.2, 6.5, 40], [0, 2.5, -60], 62);
  // plaza wide with stupa
  await snap('plaza_wide', [-26, 9, 26], [0, 4, 0], 58);
  // aerial over Thamel
  await snap('aerial', [70, 85, 70], [0, 0, 0], 55);
  await thaw();
}
await load('?time=0.5');
{
  await freeze();
  await snap('market_close', [4.5, 1.7, 10], [8, 1.1, 12], 50);
  await snap('stupa_close', [9, 2.2, 9], [0, 5, 0], 52);
  await thaw();
}
await load('?time=0.92');
{
  await freeze();
  await snap('night_signs', [2.2, 5.5, 40], [0, 3, -60], 62);
  await snap('night_crowd', [3.5, 1.8, 12], [-4, 1.2, 20], 54);
  await thaw();
}

// ---------- C. drive POV day + dusk ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, -30);
    g.player.heading = 0;
    const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
    if (v) { v.pos.set(1.5, 0, -31.5); v.mesh.position.copy(v.pos); }
    return window.__giveCar();
  });
  await page.evaluate(() => {
    const g = window.__game;
    g.__carry = setInterval(() => {
      const v = g.state.vehicle;
      if (!v) { clearInterval(g.__carry); return; }
      v.pos.z -= 2.2;
      v.speed = 13;
    }, 120);
  });
  await page.waitForTimeout(3200);
  await page.screenshot({ path: 'shots/s39_drive_day.png' });
  await page.evaluate(() => clearInterval(window.__carry));
  console.log('shot drive_day');
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
