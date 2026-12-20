// s34 fresh-eyes batch: scenes still never judged as themselves.
//   A. DUSK MOONRISE from an open vantage (s33 carry-forward: the canyon
//      blocked the horizon and the shot was never composed).
//   B. THE CAR-JACK MOMENT: phase-5 car stealing was signed off as "E enters
//      nearest vehicle" — the actual transition on screen never judged.
//   C. NIGHT POLICE CHASE close-up: the chase was judged in daylight (s25);
//      the lightbar, headlamps and rear plate at NIGHT never were.
// Harness traps respected: sim steps via __stepOnce (rAF is headless-throttled),
// deterministic vantages, freeze rAF before shots, moon read from world pos.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4250;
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
async function setTime(t) {
  await page.evaluate(tt => { const g = window.__game; g.dayNight.time = tt; g.dayNight.loadshedding = false; }, t);
  await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__stepOnce(1 / 30); });
}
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
  await page.screenshot({ path: `shots/s34_${name}.png` });
  console.log('shot', name);
}
async function moonPos() {
  return page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0)];
  });
}

// ---------- A. dusk moonrise ----------
await load('?time=0.5');
{
  for (const t of [0.76, 0.79, 0.82]) {
    await setTime(t);
    const mp = await moonPos();
    const el = Math.atan2(mp[1], Math.hypot(mp[0], mp[2])) * 180 / Math.PI;
    console.log(`time ${t}: moon world`, JSON.stringify(mp), `elev ${el.toFixed(1)}deg`);
    if (mp[1] < 0) continue;
    await freeze();
    // open vantage: east edge of the city block field, moon rises east
    await snap(`moonrise_east_t${t}`, [300, 3.5, mp[2] * 0.5], [mp[0], mp[1], mp[2]], 55);
    // money shot: moon over the city skyline (look back west over the roofs)
    await snap(`moonrise_skyline_t${t}`, [240, 6, mp[2] * 0.6], [mp[0] * 0.3, mp[1] * 0.5 + 20, mp[2] * 0.6 - 60], 55);
    await thaw();
  }
}

// ---------- B. the car-jack moment ----------
await load('?time=0.5');
{
  const placed = await page.evaluate(() => {
    const g = window.__game;
    const car = g.vehicles.vehicles.find(v => v.mode === 'parked' && v.kind === 'car' && !v.wrecked);
    if (!car) return null;
    car.pos.set(0, 0, 40);
    car.heading = 0;
    car.mesh.position.copy(car.pos);
    car.mesh.rotation.set(0, 0, 0);
    g.player.placeAt(new g.THREE.Vector3(2.6, 0, 43.2), Math.PI); // driver side, facing the car
    return true;
  });
  console.log('jack setup', placed);
  await freeze();
  await snap('jack_before', [7.5, 2.4, 52], [1.4, 1.2, 41], 50);
  await thaw();
  // press E for real — the actual steal path
  await page.keyboard.press('e');
  await page.evaluate(() => { for (let i = 0; i < 10; i++) window.__stepOnce(1 / 30); });
  await freeze();
  const st = await page.evaluate(() => {
    const g = window.__game;
    return { driving: g.state.driving, playerVisible: g.player.model.visible, vpos: g.state.vehicle ? [+g.state.vehicle.pos.x.toFixed(1), +g.state.vehicle.pos.z.toFixed(1)] : null };
  });
  console.log('after E', JSON.stringify(st));
  await snap('jack_after', [7.5, 2.4, 52], [1.4, 1.2, 41], 50);
  // mid-transition: what would a viewer see between the two frames?
  await snap('jack_player_close', [4.0, 1.7, 47], [1.0, 1.1, 40.5], 46);
  await thaw();
}

// ---------- C. night police chase close-up ----------
await load('?time=0.5');
{
  await setTime(0.92);
  await page.evaluate(() => {
    const g = window.__game;
    g.player.placeAt(new g.THREE.Vector3(0, 0, 0), 0); // downtown, on a road
    g.police.addCrime(3);
  });
  // let cruisers spawn + drive toward the player
  await page.evaluate(() => { for (let i = 0; i < 150; i++) window.__stepOnce(1 / 30); });
  const info = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers.map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), d: +v.pos.distanceTo(g.player.pos).toFixed(0) }));
    return { stars: g.police.stars, cruisers: c, playerPos: [g.player.pos.x, g.player.pos.z] };
  });
  console.log('chase', JSON.stringify(info));
  const c = info.cruisers.slice().sort((a, b) => a.d - b.d)[0];
  if (c) {
    await freeze();
    // street-level close-up from ahead-left of the cruiser
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await snap('chase_night_close', [c.x + fx * 5 + 3.5, 1.8, c.z + fz * 5 + 4], [c.x, 1.2, c.z], 46);
    await snap('chase_night_rear', [c.x - fx * 6, 2.0, c.z - fz * 6], [c.x, 1.1, c.z], 46);
    // both bar states
    await page.evaluate(([x, z]) => {
      const g = window.__game;
      const cr = g.police.cruisers.reduce((a, b) => a.pos.distanceTo(new g.THREE.Vector3(x, 0, z)) < b.pos.distanceTo(new g.THREE.Vector3(x, 0, z)) ? a : b);
      if (cr.lightbar) { cr.lightbar[0].material.emissiveIntensity = 0.1; cr.lightbar[1].material.emissiveIntensity = 1.6; }
    }, [c.x, c.z]);
    await snap('chase_night_close_b', [c.x + fx * 5 + 3.5, 1.8, c.z + fz * 5 + 4], [c.x, 1.2, c.z], 46);
    await thaw();
  }
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
