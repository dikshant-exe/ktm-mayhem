// s30 fresh-eyes batch: scenes no session has judged as THEMSELVES —
//   A. the tempo parade mid-flight (s11 only verified it files past ramps)
//   B. animals at NIGHT (cows/dogs judged daylight-only in s12)
//   C. the lamp-post close-up (carried: bare floating glowing cube)
//   D. taillight pads close-up (carried: flat salmon squares at ~4m)
//   E. grey-slab hunt: glancing corner sweeps at mission-marker range
// Frozen-frame custom camera pattern (chase cam can't be parked).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4231', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4231/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s30_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- A. tempo parade mid-flight ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    g.swarm.timer = 0.01; // force spawn on the next tick
    // let the sim tick spawn the convoy
    return new Promise(res => {
      const iv = setInterval(() => {
        if (g.swarm.active) {
          clearInterval(iv);
          const v = g.swarm.convoy[0];
          res({ n: g.swarm.convoy.length, x: v.pos.x, z: v.pos.z, h: v.heading, sp: v.speed });
        }
      }, 200);
      setTimeout(() => { clearInterval(iv); res(null); }, 20000);
    });
  });
  console.log('parade', JSON.stringify(info));
  if (info) {
    await page.waitForTimeout(1200); // let the convoy get into motion
    const st = await page.evaluate(() => {
      const g = window.__game;
      return g.swarm.convoy.map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), sp: +v.speed.toFixed(1) }));
    });
    console.log('parade live', JSON.stringify(st));
    await freeze();
    // side-on view of the middle of the convoy
    const m = st[Math.floor(st.length / 2)];
    const fx = Math.sin(m.h), fz = Math.cos(m.h);
    await snap('parade_side', [m.x - fz * 11 + 3, 2.0, m.z + fx * 11 + 2], [m.x, 1.0, m.z]);
    await snap('parade_front', [m.x + fx * 14 + 3, 2.4, m.z + fz * 14 + 2], [m.x, 1.0, m.z]);
    await thaw();
  }
}

// ---------- B. animals at night ----------
await load('?time=0.97');
{
  const st = await page.evaluate(() => {
    const g = window.__game;
    const cows = (g.cows?.cows || []).map(c => ({ x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1) }));
    const dogs = (g.cows?.dogs || []).map(d => ({ x: +d.pos.x.toFixed(1), z: +d.pos.z.toFixed(1) }));
    return { cows, dogs };
  });
  console.log('animals', JSON.stringify(st));
  await freeze();
  const pick = st.cows[0] || st.dogs[0];
  if (pick) {
    await snap('animal_night', [pick.x + 5, 1.7, pick.z + 5], [pick.x, 0.8, pick.z]);
    await snap('animal_night_close', [pick.x + 2.6, 1.1, pick.z + 2.6], [pick.x, 0.7, pick.z]);
  }
  await thaw();
}

// ---------- C. lamp-post close-up (nearest intersection corner) ----------
await load('?time=0.5');
{
  const lp = await page.evaluate(() => {
    const g = window.__game;
    // lamps sit at rx+ROAD_HALF+0.3 for every road pair — use the first
    return { lamp: null }; // geometry probe below instead
  });
  await freeze();
  // lamp corner near the plaza: roads include -92..; pick the (46,46) corner lamp
  const lx = 46 + 5 + 0.3, lz = 46 + 5 + 0.3;
  await snap('lamp_day', [lx + 3.4, 1.7, lz + 3.0], [lx - 0.5, 5.0, lz]);
  await snap('lamp_day_tight', [lx + 1.8, 5.2, lz + 1.6], [lx - 0.5, 5.3, lz]);
  await thaw();
}

// ---------- D. taillight pads close-up on a parked car ----------
{
  const car = await page.evaluate(() => {
    const g = window.__game;
    // vehicles is a VehicleSystem: .vehicles is the list
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind !== 'scooter');
    return list.slice(0, 8).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind }));
  });
  console.log('parked cars', JSON.stringify(car));
  if (car.length) {
    const c = car[0];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await snap('tail_pads', [c.x - fx * 4.2 + 1.0, 1.2, c.z - fz * 4.2 + 0.6], [c.x, 0.9, c.z]);
    await snap('tail_pads_tight', [c.x - fx * 2.2 + 0.6, 1.0, c.z - fz * 2.2 + 0.4], [c.x, 0.85, c.z]);
  }
}

// ---------- E. grey-slab hunt: glancing corner sweeps ----------
await load('?time=0.5');
{
  // The s25 sighting was in s25_mission_marker_far — a far shot of a mission
  // marker. Sweep several corners at glancing angles looking for grey box +
  // saturated red slab top.
  const spots = [
    [[20, 2.2, -60], [46, 1.2, -46]], [[-60, 2.2, 20], [-46, 1.2, 46]],
    [[60, 2.2, 60], [46, 1.2, 46]], [[-20, 2.2, -60], [-46, 1.2, -46]],
    [[8, 2.0, -88], [0, 1.2, -92]], [[-88, 2.0, -8], [-92, 1.2, 0]],
    [[30, 2.4, 74], [46, 1.4, 92]], [[74, 2.4, -30], [92, 1.4, -46]],
  ];
  let i = 0;
  for (const [f, t] of spots) { await snap(`sweep${i++}`, f, t); }
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
