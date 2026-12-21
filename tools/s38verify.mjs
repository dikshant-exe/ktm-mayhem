// s38 verify: fixes reshoot with the vantage CLEARED of ambient traffic
// (s31/s38 engulf trap). Targets:
//   A. sedan-sports + suv close-ups, clean vantage (was ambiguous/engulfed).
//   B. BLACK-PAINT A/B: hatchback-sports clone painted 0x31363b (old) vs
//      0x454b52 (new) — body/trim must read as two tones.
//   C. TAXI IN THE FLEET: spawn 'car' until the taxi model appears; front
//      quarter + roof-sign close-up, forced mustard.
//   D. PARKED-LAMP NIGHT A/B: parked vs AI car side by side at night —
//      parked must sit dark.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4285;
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
  await page.screenshot({ path: `shots/s38v_${name}.png` });
  console.log('shot', name);
}
// spawn helper: retry-construct until the wanted model; move every OTHER
// vehicle 90m away so the x=0 lane is clean for the shot.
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
    out.push({ name, z, paint: found.mesh.userData.paint ? found.mesh.userData.paint.color.getHexString() : '?' });
    z -= 14;
  }
  for (const v of g.vehicles.vehicles) {
    if (out.some(o => Math.abs(v.pos.z - o.z) < 0.5) || v.kind === 'scooter') continue;
    if (Math.abs(v.pos.x) < 45 && Math.abs(v.pos.z) < 90) { v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos); }
  }
  return out;
}, names);

// ---------- A. clean sedan-sports + suv ----------
await load('?time=0.5');
{
  const picks = await spawnClean([['sedan-sports', 'car'], ['suv', 'car'], ['hatchback-sports', 'car'], ['ambulance', 'micro']]);
  console.log('picks', JSON.stringify(picks));
  await freeze();
  await snap('sedansports_fq', [4.2, 2.3, 5.5], [0, 1.0, 0], 44);
  await snap('sedansports_rq', [-4.2, 2.3, -5.5], [0, 1.0, 0], 44);
  await snap('suv_fq', [4.2, 2.3, -8.5], [0, 1.0, -14], 44);
  await snap('nose_suv', [2.6, 1.0, -8.2], [0, 0.75, -14], 42);
  await snap('nose_ambulance', [3.0, 1.2, -22.2], [0, 0.85, -28], 42);
  await thaw();
}

// ---------- B. black-paint A/B ----------
await load('?time=0.5');
{
  const ok = await page.evaluate(() => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) if (Math.abs(v.pos.x) < 45) { v.pos.set(120, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    const old = g.assets.cloneCar('hatchback-sports', 4.4, 0x31363b);
    const neu = g.assets.cloneCar('hatchback-sports', 4.4, 0x454b52);
    old.scene.position.set(-3, 0, 6); old.scene.rotation.set(0, 0.5, 0);
    neu.scene.position.set(3, 0, 6); neu.scene.rotation.set(0, -0.5, 0);
    g.scene.add(old.scene, neu.scene);
    return 1;
  });
  console.log('ab', ok);
  await freeze();
  await snap('black_ab', [0, 2.0, 14], [0, 1.0, 6], 48);
  await snap('black_ab_close', [1.2, 1.4, 10.5], [3, 0.9, 6], 46);
  await thaw();
}

// ---------- C. taxi in the fleet ----------
await load('?time=0.5');
{
  const picks = await spawnClean([['taxi', 'car']]);
  console.log('taxi pick', JSON.stringify(picks));
  await freeze();
  await snap('fleet_taxi_fq', [4.2, 2.3, 5.5], [0, 1.0, 0], 44);
  await snap('fleet_taxi_side', [6.5, 2.6, 3], [0, 1.1, 0], 42);
  await snap('fleet_taxi_sign', [1.4, 3.1, 2.6], [0, 2.2, 0], 40);
  await thaw();
}

// ---------- D. parked-lamp night A/B ----------
await load('?time=0.5');
{
  const state = await page.evaluate(() => {
    const g = window.__game;
    const mk = (kind) => new (g.vehicles.vehicles[0].constructor)(kind, 'parked');
    let ai = null;
    for (let t = 0; t < 60 && !ai; t++) {
      const veh = mk('car');
      if (veh.mesh.userData.carName === 'suv' && !veh.wrecked) ai = veh;
      else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    let pk = null;
    for (let t = 0; t < 60 && !pk; t++) {
      const veh = mk('car');
      if (veh.mesh.userData.carName === 'suv-luxury' && !veh.wrecked) pk = veh;
      else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (!ai || !pk) return { ok: false };
    g.vehicles.add(ai); g.vehicles.add(pk);
    ai.mode = 'ai'; ai.pos.set(-2.6, 0, 0); ai.mesh.position.copy(ai.pos); ai.axis = 'z'; ai.heading = 0;
    pk.mode = 'parked'; pk.pos.set(2.6, 0, 0); pk.mesh.position.copy(pk.pos);
    for (const v of g.vehicles.vehicles) {
      if (v === ai || v === pk || v.kind === 'scooter') continue;
      if (Math.abs(v.pos.x) < 45 && Math.abs(v.pos.z) < 90) { v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
    return { ok: true };
  });
  console.log('ab-night', JSON.stringify(state));
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
  });
  await step(20);
  await freeze();
  await snap('night_parked_ab', [0, 2.4, 11], [0, 1.0, 0], 50);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
