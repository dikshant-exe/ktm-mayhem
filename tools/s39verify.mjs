// s39 verify: taxi sign (day macro + side + night), ambulance rear (day),
// plaza_wide + market_close re-shot from vantages clear of buildings.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4301;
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
  await page.screenshot({ path: `shots/s39v_${name}.png` });
  console.log('shot', name);
}
// studio: spawn subjects on the rooftop of nothing — 60m up, sky backdrop
async function studio(cars) {
  return page.evaluate((cars) => {
    const g = window.__game, T = window.THREE;
    const row = new T.Group();
    const out = [];
    let x = 0;
    for (const [kind, name] of cars) {
      let found = null;
      for (let t = 0; t < 120 && !found; t++) {
        const veh = new (g.vehicles.vehicles[0].constructor)(kind, 'parked');
        if (veh.mesh.userData.carName === name && !veh.wrecked) found = veh;
        else veh.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      }
      if (!found) { out.push({ name, miss: true }); continue; }
      g.vehicles.add(found);
      const b = new T.Box3().setFromObject(found.mesh);
      const size = b.getSize(new T.Vector3());
      found.pos.set(x, 60, 0);
      found.mesh.position.copy(found.pos);
      found.mesh.rotation.set(0, Math.PI / 2, 0); // nose +x, side faces camera
      found.mode = 'parked';
      out.push({ name, x });
      x += size.z + 6;
    }
    g.scene.add(row);
    window.__row = row;
    return out;
  }, cars);
}
// clear every other vehicle far away
const clearOthers = () => page.evaluate(() => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) {
    if (window.__row && v.mesh.parent !== null && v.pos.y > 30) continue;
    v.pos.set(300 + Math.random() * 100, 0, v.pos.z);
    v.mesh.position.copy(v.pos);
  }
});

// ---- A. taxi sign day ----
await load('?time=0.5');
await studio([['car', 'taxi']]);
await clearOthers();
await freeze();
await snap('taxi_sign_day', [1.2, 62.6, -5.2], [0, 61.3, 0], 40);
await snap('taxi_sign_macro', [0.75, 62.15, 0.5], [0, 61.55, 0], 32);
await snap('taxi_sign_side', [4.5, 62.35, -0.3], [0, 62.1, -0.25], 34);
await snap('taxi_sign_rear', [0.05, 62.3, -4.2], [0, 62.05, -0.25], 34);
await thaw();

// ---- B. ambulance rear day ----
await load('?time=0.5');
await studio([['micro', 'ambulance']]);
await clearOthers();
await freeze();
await snap('amb_rear_day', [0.3, 61.9, -8.5], [0, 61.1, 0], 44);
await snap('amb_side_day', [7.5, 62.0, -2.5], [0, 61.0, 0], 44);
await thaw();

// ---- C. taxi sign night ----
await load('?time=0.92');
await studio([['car', 'taxi']]);
await clearOthers();
await freeze();
await snap('taxi_sign_night', [1.2, 62.6, -5.2], [0, 61.3, 0], 40);
await thaw();

// ---- D. plaza + market re-shot (vantages clear of geometry) ----
await load('?time=0.5');
await freeze();
// plaza vantage ON the open plaza ([-14,7,20] sits inside a Thamel block)
await snap('plaza_wide2', [9, 3, 17], [0, 4, 0], 58);
// market: aim at a real stall group from across the road
const stall = await page.evaluate(() => {
  const g = window.__game;
  const gr = g.market.groups[Math.floor(g.market.groups.length / 2)];
  const p = gr.position;
  return { x: p.x, z: p.z };
});
console.log('stall at', JSON.stringify(stall));
await snap('market_close2', [9.5, 2, stall.z + 0.8], [stall.x, 1.0, stall.z], 52);
await thaw();
await load('?time=0.92');
await freeze();
await snap('night_signs2', [2.2, 5.5, 40], [0, 3, -60], 62);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
