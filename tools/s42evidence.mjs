// s42 fresh-eyes sweep.
//   A. The WEST pagoda temple landmark — never judged as itself (the central
//      plaza stupa got s5/s14b; the east stupa s6/s16/s22; the west pagoda
//      only a passing black-diamond fix in s6).
//   B. Carried-forward items that never landed:
//      1. night parked-taxi roof sign emissive (s40 macro failed — spawn at
//         a road centre this time, aim at the real sign position)
//      2. ambulance window band boldness (s39 PASS-with-nit)
//      3. garbage-truck front arms at-range (s39 nit)
//      4. courtyard dirt strip — visible from the street? (s41 said
//         street-invisible, never actually proven with a street shot)
//      5. tall blank brick end-gable on the east transition street (s41 mild)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4294;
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
  await page.screenshot({ path: `shots/s42_${name}.png` });
  console.log('shot', name);
}

// ---------- A. west pagoda temple landmark ----------
const TX = -69, TZ = -69; // landmark block '2,2' — roads[2..3] mid = (-92+-46)/2
await load('?time=0.5');
{
  await freeze();
  // clear ambient traffic around the square
  await page.evaluate(([tx, tz]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (v.kind === 'scooter') continue;
      if (Math.hypot(v.pos.x - tx, v.pos.z - tz) < 30) { v.pos.set(150, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
  }, [TX, TZ]);
  // 3/4 across the square
  await snap('pagoda_34', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  // straight-on from the south steps (cella, torana, both tiers)
  await snap('pagoda_front', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  // close: plinth steps + door/torana detail
  await snap('pagoda_detail', [TX + 3.5, 1.9, TZ + 10], [TX, 2.6, TZ + 1], 48);
  // roof tiers + gajur from a raised diagonal
  await snap('pagoda_tiers', [TX - 12, 12, TZ + 14], [TX, 8.5, TZ], 50);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('pagoda_night', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  await snap('pagoda_front_night', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  await thaw();
}

// ---------- B1. night parked-taxi roof sign (road centre this time) ----------
await load('?time=0.93');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    let veh = null;
    for (let t = 0; t < 90 && !veh; t++) {
      const v = new (g.vehicles.vehicles[0].constructor)('car', 'parked');
      if (v.mesh.userData.carName === 'taxi' && !v.wrecked) veh = v;
      else v.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (!veh) return { have: false };
    g.vehicles.add(veh);
    veh.pos.set(0, 0, 30); veh.mesh.position.copy(veh.pos);
    veh.mesh.rotation.set(0, 0, 0); veh.mode = 'parked';
    // aim at the REAL topper position: world bbox of meshes named like sign/topper
    let lo = new g.THREE.Vector3(1e9, 1e9, 1e9), hi = new g.THREE.Vector3(-1e9, -1e9, -1e9);
    veh.mesh.updateMatrixWorld(true);
    veh.mesh.traverse(o => {
      if (o.isMesh && o.geometry) {
        const names = (o.material && o.material.map ? '' : '') + (o.name || '');
        if (/sign|top|taxi/i.test(o.name) || o.userData.isSign) {
          o.geometry.computeBoundingBox();
          const b = o.geometry.boundingBox;
          lo.min = lo.min.min(b.min.clone().applyMatrix4(o.matrixWorld));
          hi.max = hi.max.max(b.max.clone().applyMatrix4(o.matrixWorld));
        }
      }
    });
    return { have: true, lo: lo.toArray(), hi: hi.toArray() };
  });
  console.log('taxi topper', JSON.stringify(info));
  await freeze();
  if (info.have) {
    const c = [(info.lo[0] + info.hi[0]) / 2, (info.lo[1] + info.hi[1]) / 2, (info.lo[2] + info.hi[2]) / 2];
    await snap('taxi_sign_night', [c[0] + 0.9, c[1] + 0.15, c[2] + 2.6], c, 40);
    await snap('taxi_sign_night_wide', [1.8, 2.6, 34.5], [0, 1.6, 30], 50);
  }
  await thaw();
}

// ---------- B2/B3. ambulance window band + garbage-truck arms at range ----------
await load('?time=0.5');
{
  const picks = await page.evaluate(() => {
    const g = window.__game;
    const out = [];
    for (const name of ['ambulance', 'garbage-truck']) {
      let found = null;
      for (let t = 0; t < 90 && !found; t++) {
        const v = new (g.vehicles.vehicles[0].constructor)('micro', 'parked');
        if (v.mesh.userData.carName === name && !v.wrecked) found = v;
        else v.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      }
      if (found) { g.vehicles.add(found); out.push(found); }
    }
    return out.map((v, i) => { const z = 40 + i * 14; v.pos.set(0, 0, z); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, 0, 0); v.mode = 'parked'; return { n: v.mesh.userData.carName, z }; });
  });
  console.log('picks', JSON.stringify(picks));
  await freeze();
  const amb = picks.find(p => p.n === 'ambulance'), gb = picks.find(p => p.n === 'garbage-truck');
  if (amb) {
    await snap('amb_band_macro', [2.6, 1.6, amb.z + 3.2], [0, 1.4, amb.z], 42);
    // at gameplay range (~12m) — the s39 nit was about at-range read
    await snap('amb_band_range', [4.0, 2.2, amb.z + 12], [0, 1.2, amb.z], 45);
  }
  if (gb) {
    await snap('gb_front_range', [3.0, 2.0, gb.z + 12], [0, 1.2, gb.z], 45);
    await snap('gb_front_macro', [1.8, 1.6, gb.z + 4.5], [0, 1.1, gb.z], 44);
  }
  await thaw();
}

// ---------- B4. courtyard dirt strip from the street ----------
await load('?time=0.5');
{
  await freeze();
  // generic block between roads x=-92 and x=-46, block centre (-69, 69).
  // Stand ON the street (x=-46) at eye level, look into the block interior.
  await snap('courtyard_from_street', [-46.2, 1.7, 69], [-69, 2.2, 69], 70);
  // slightly above (as if from a following camera over a wall)
  await snap('courtyard_from_street_hi', [-45.5, 4.5, 69], [-69, 2.0, 69], 60);
  await thaw();
}

// ---------- B5. east transition end-gable ----------
await load('?time=0.5');
{
  await freeze();
  // the s41 verdict named a huge blank brick gable on the east street
  await snap('east_gable_a', [50, 5.0, 6], [92, 4, 3], 55);
  await snap('east_gable_b', [62, 3.0, 14], [92, 6, 2], 60);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
