// s38 fresh-eyes batch. Targets:
//   A. NEVER-JUDGED FLEET MODELS close-up: sedan-sports, hatchback-sports,
//      suv, suv-luxury (car class), delivery, garbage-truck, ambulance
//      (micro class). s35 judged sedan/van/truck/police; these seven have
//      never been judged as themselves — the s35 two-tone respray, s34
//      colormap fix, s30 raycast lamps and s33 soot all landed on them
//      sight-unseen.
//   B. THE UNUSED TAXI GLB: 'taxi' is in CAR_FILES (downloaded, paid
//      payload) but absent from CAR_MODELS/MICRO_MODELS — it never spawns.
//      Render it next to the mustard-painted sedan to decide: wire it in
//      or drop it.
//   C. NIGHT REGRESSION: one car-class + one micro-class model at night.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4283;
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
  await page.screenshot({ path: `shots/s38_${name}.png` });
  console.log('shot', name);
}

// ---------- A. never-judged fleet models ----------
await load('?time=0.5');
{
  const picks = await page.evaluate(() => {
    const g = window.__game;
    const want = [
      ['sedan-sports', 'car'], ['hatchback-sports', 'car'], ['suv', 'car'],
      ['suv-luxury', 'car'], ['delivery', 'micro'], ['garbage-truck', 'micro'],
      ['ambulance', 'micro'],
    ];
    const out = [];
    for (const [name, kind] of want) {
      let found = null;
      for (let t = 0; t < 90 && !found; t++) {
        const veh = new (g.vehicles.vehicles[0].constructor)(kind, 'parked');
        const n = veh.mesh.userData.carName;
        if (n === name && !veh.wrecked) found = veh;
        else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      }
      if (found) { g.vehicles.add(found); out.push(found); }
    }
    return out.map((v, i) => {
      const z = -36 + i * 12;
      v.pos.set(0, 0, z);
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, 0.4, 0);
      v.mode = 'parked';
      return { i, n: v.mesh.userData.carName, paint: v.mesh.userData.paint ? v.mesh.userData.paint.color.getHexString() : '?', z };
    });
  });
  console.log('picks', JSON.stringify(picks));
  await freeze();
  for (const p of picks) {
    const z = p.z;
    await snap(`fq_${p.n}`, [4.2, 2.3, z + 5.5], [0, 1.0, z], 44);
    await snap(`rq_${p.n}`, [-4.2, 2.3, z - 5.5], [0, 1.0, z], 44);
  }
  // low nose close-up on two silhouettes (lamp/plate mounting at bumper height)
  await snap('nose_suv', [3.0, 1.15, 11.5], [0, 0.8, 8], 42);
  await snap('nose_ambulance', [3.2, 1.35, -0.5], [0, 0.9, -12], 42);
  await thaw();
}

// ---------- B. the unused taxi GLB ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    const A = g.assets;
    const have = !!A.cars && !!A.cars['taxi'];
    if (!have) return { have: false };
    const built = A.cloneCar('taxi', 4.4, 0xc9a227);
    g.scene.add(built.scene);
    built.scene.position.set(0, 0, 6);
    built.scene.rotation.set(0, 0.4, 0);
    // reference: mustard sedan from the live fleet
    const sedan = g.vehicles.vehicles.find(v => v.mesh.userData.carName === 'sedan' && !v.wrecked);
    if (sedan) {
      sedan.pos.set(0, 0, -8); sedan.mesh.position.copy(sedan.pos);
      sedan.mesh.rotation.set(0, 0.4, 0); sedan.mode = 'parked';
    }
    return { have: true };
  });
  console.log('taxi', JSON.stringify(info));
  if (info.have) {
    await freeze();
    await snap('taxi_gl', [4.2, 2.3, 11.5], [0, 1.0, 6], 44);
    await snap('taxi_lineup', [7, 3.2, 14], [0, 1.0, -2], 40);
    await thaw();
  }
}

// ---------- C. night regression ----------
await load('?time=0.5');
{
  const picks = await page.evaluate(() => {
    const g = window.__game;
    const out = [];
    for (const [name, kind] of [['suv-luxury', 'car'], ['delivery', 'micro']]) {
      let found = null;
      for (let t = 0; t < 90 && !found; t++) {
        const veh = new (g.vehicles.vehicles[0].constructor)(kind, 'parked');
        if (veh.mesh.userData.carName === name && !veh.wrecked) found = veh;
        else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      }
      if (found) { g.vehicles.add(found); out.push(found); }
    }
    return out.map((v, i) => {
      const z = 10 - i * 22;
      v.pos.set(0, 0, z);
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, -0.3, 0);
      v.mode = 'parked';
      return { i, n: v.mesh.userData.carName, z };
    });
  });
  console.log('night picks', JSON.stringify(picks));
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
  });
  await step(20);
  await freeze();
  await snap('night_suvluxury', [4.2, 2.3, 16.5], [0, 1.0, 10], 44);
  await snap('night_delivery', [4.2, 2.3, -5.5], [0, 1.0, -12], 44);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
