// s33 fresh-eyes batch: scenes never judged as themselves in 32 sessions.
//   A. NIGHT SKY: the moon disc (34-unit sprite, crater texture) and the
//      520-point starfield have only ever appeared in the corner of wide
//      night shots — never judged AS themselves at crop distance.
//   B. UTILITY POLES + WIRES: city.js builds poles (cylinder+arm) and
//      sagging LineSegments wires; judged only as "wires-up canyon" scenery
//      in s22. Close-up pole/wire look never judged (LineBasicMaterial is
//      always 1px hairline — the known toy risk).
//   C. DAMAGE STATE: a beaten (health<25) vehicle smokes via main.js; the
//      smoking-not-yet-wrecked state itself was never a judged shot.
//   D. s32 carried-forward: snow streaks on the near mountain ring at
//      glancing street angles read "slightly paint-like" — re-judge.
// Harness traps respected: deterministic vantages (no clear-line picker),
// freeze rAF before sim manipulation, night via dayNight.time + rendered
// frame wait, loadshedding pinned.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4246;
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
async function snap(name, from, to, fov = 62) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s33_${name}.png` });
  console.log('shot', name);
}
async function night(t) {
  await page.evaluate(tt => {
    const g = window.__game;
    g.dayNight.time = tt;
    g.dayNight.loadshedding = false;
  }, t);
  const n0 = await page.evaluate(() => window.__frameN || 0);
  await page.waitForFunction(n => window.__frameN >= n + 3, n0 + 3, { timeout: 30000 })
    .catch(() => console.log('frame wait timeout'));
}

// ---------- A. night sky: moon + stars ----------
await load('?time=0.5');
{
  const moon = await page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0)];
  });
  console.log('moon at', JSON.stringify(moon));
  const [mx, my, mz] = moon;
  const dist = Math.hypot(mx, my, mz);
  // camera on the street at the plaza, looking up at the moon
  await night(0.97);
  await freeze();
  const scale = 60 / dist;
  await snap('moon_sky', [mx * scale, 1.7, mz * scale], [mx, my, mz], 55);
  await snap('moon_close', [mx * (dist - 300) / dist, my * (dist - 300) / dist, mz * (dist - 300) / dist], [mx, my, mz], 30);
  // stars over the north ridge: aim above the near ring from a street vantage
  await snap('stars_ridge', [0, 1.7, 120], [0, 220, 800], 60);
  await thaw();
}

// ---------- B. utility pole + wires close-up ----------
await load('?time=0.5');
{
  // deterministic pole: roads are multiples of 46; poles at [r+5.5, rj+23]
  // (city.js pole loop). Nearest legal street vantage: stand on the road.
  await freeze();
  const px = -46 + 5.5, pz = -46 + 23;
  await snap('pole_day', [px + 7, 1.7, pz - 9], [px, 5.5, pz], 55);
  await snap('wires_along', [px + 2, 1.7, pz - 14], [px, 5.6, pz + 16], 55);
  await thaw();
  await night(0.88); // dusk: wires against sky
  await freeze();
  await snap('pole_dusk', [px + 7, 1.7, pz - 9], [px, 5.5, pz], 55);
  await snap('wires_dusk_along', [px + 2, 1.7, pz - 14], [px, 5.6, pz + 16], 55);
  await thaw();
}

// ---------- C. damage state: beaten vehicle smoking ----------
await load('?time=0.5');
{
  const hit = await page.evaluate(() => {
    const g = window.__game;
    const vs = g.vehicles.vehicles.filter(v => !v.wrecked && v.mode !== 'parked' && v.kind !== 'scooter');
    const v = vs.find(v => Math.abs(v.pos.x) < 60 && Math.abs(v.pos.z) < 60) || vs[0];
    if (!v) return null;
    // park it deterministically on the empty straight road, then beat it
    v.pos.set(0, 0, 60);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.3, 0);
    v.mode = 'parked';
    v.takeDamage(95); // health 5 -> heavy smoke (main.js smokes below 55)
    return { x: v.pos.x, z: v.pos.z, hp: v.health, kind: v.kind };
  });
  console.log('beaten', JSON.stringify(hit));
  if (hit) {
    // let the smoke pool emit for a few sim frames
    await page.evaluate(() => {
      const g = window.__game;
      for (let i = 0; i < 90; i++) g.smoke.update(1 / 30);
    });
    await freeze();
    await snap('damage_smoke', [hit.x + 6, 2.2, hit.z + 8], [hit.x, 1.0, hit.z], 55);
    await snap('damage_close', [hit.x + 3.2, 1.6, hit.z + 4.5], [hit.x, 0.9, hit.z], 50);
    await thaw();
  }
}

// ---------- D. s32 carried-forward: near-ring snow streaks at street angle ----------
await load('?time=0.5');
{
  await freeze();
  // glancing street view toward the near ring (NE foot, the s32 fix vantage)
  await snap('ring_street_angle', [0, 2.0, 150], [-120, 60, 1200], 50);
  await snap('ring_street_angle2', [-46, 2.0, 150], [60, 80, 1300], 45);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
