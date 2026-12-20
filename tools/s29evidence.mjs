// s29 fresh-eyes batch: the ACTION STATES no session has ever judged on
// their own — a live race mid-flight (rivals + checkpoint + player in the
// pack), the stunt jump AIRBORNE at apex, a night police close-pass
// (carried: taillight pads), and the race countdown grid.
// Frozen-frame custom camera (chase cam can't be parked / settles late).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4229', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4229/${q}`, { waitUntil: 'load' });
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
  await page.screenshot({ path: `shots/s29_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- A. race countdown grid (2 rivals at the gate) ----------
await load('?time=0.5');
{
  const st = await page.evaluate(() => {
    const g = window.__game;
    g.races.state = 'countdown';
    g.races.countdown = 2.0;
    g.races._spawnRivals();
    g.races.cpMarker.visible = false;
    return { start: [g.races.ring.position.x, g.races.ring.position.z] };
  });
  console.log('race grid', JSON.stringify(st));
  await page.waitForTimeout(1500); // rig ticks / light updates
  await freeze();
  // gate at (0,-30) on the x=0 road; rivals grid up south of it facing south
  await snap('race_grid', [-8.5, 2.2, -19], [0, 1.3, -31]);
  await snap('race_grid_side', [9.5, 2.0, -24], [-1, 1.2, -30]);
  await thaw();
}

// ---------- B. race mid-flight: rivals racing toward CP1 ----------
{
  const live = await page.evaluate(() => {
    const g = window.__game;
    g.races.state = 'racing';
    g.races.countdown = 0;
    g.races.myTime = 8;
    for (const r of g.races.rivals) { r.finished = false; r.wrecked = false; }
    // headless rAF barely advances game time — step the race deterministically
    const f = g.focus().pos; // focus is a getter function: call it
    for (let i = 0; i < 260; i++) g.races.update(0.05, f, false); // 13 game-s
    return {
      state: g.races.state,
      rivals: g.races.rivals.map(r => ({ x: +r.pos.x.toFixed(1), z: +r.pos.z.toFixed(1), h: +r.heading.toFixed(2), vel: +r.vel.length().toFixed(1), cp: r.cpIdx })),
      cp: [g.races.cpMarker.position.x, g.races.cpMarker.position.z],
    };
  });
  console.log('race live', JSON.stringify(live));
  await freeze();
  if (live.rivals.length) {
    const m = live.rivals[0];
    const fx = Math.sin(m.h), fz = Math.cos(m.h);
    await snap('race_pack', [m.x - fx * 9 + 5, 2.0, m.z - fz * 9 + 4], [m.x, 1.0, m.z]);
    if (live.rivals[1]) {
      const r2 = live.rivals[1];
      const f2x = Math.sin(r2.h), f2z = Math.cos(r2.h);
      await snap('race_rival2', [r2.x - f2x * 7 + 4.5, 1.8, r2.z - f2z * 7 + 3], [r2.x, 1.0, r2.z]);
    }
    // checkpoint marker itself with the field approaching
    const cp = live.cp;
    await snap('race_cp', [cp[0] + 8, 2.4, cp[1] + 16], [cp[0], 1.5, cp[1]]);
  }
  await thaw();
}

// ---------- C. stunt jump AIRBORNE at apex ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    const v = g.state.vehicle;
    const r = g.stunts.ramps[0];
    // launch point: past the ramp lip, heading along the launch direction
    const fx = Math.sin(r.angle), fz = Math.cos(r.angle);
    v.pos.set(r.pos.x + fx * 9, 2.6, r.pos.z + fz * 9);
    v.heading = r.angle;
    v._airborne = true;
    v._vy = 2.0;
    v.speed = 16;
    v.mesh.position.set(v.pos.x, v.pos.y, v.pos.z);
    v.mesh.rotation.y = v.heading;
    return { x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +r.angle.toFixed(2), ramp: [r.pos.x, r.pos.z] };
  });
  console.log('jump', JSON.stringify(info));
  await page.waitForTimeout(600);
  await freeze();
  const { x, z, h } = info;
  const fx = Math.sin(h), fz = Math.cos(h);
  // chase-cam equivalent: behind and above, looking at the airborne car
  await snap('jump_apex', [x - fx * 10 + 3.5, 4.6, z - fz * 10 + 2.5], [x, 1.6, z]);
  // landing zone view: camera ahead looking back at car + ramp
  await snap('jump_landing', [x + fx * 12 + 4, 2.2, z + fz * 12 + 3], [x - fx * 4, 1.2, z - fz * 4]);
  await thaw();
}

// ---------- D. night police close-pass (carried: taillight pads) ----------
await load('?time=0.97');
{
  await page.evaluate(() => { window.__giveCar(); window.__game.police.addCrime(4); });
  await page.waitForTimeout(7000);
  const st = await page.evaluate(() => {
    const g = window.__game;
    const cs = (g.police.cruisers || []).filter(c => !c.wrecked);
    const pv = g.state.vehicle;
    return { cs: cs.map(c => ({ x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), h: +c.heading.toFixed(2) })), p: pv ? { x: +pv.pos.x.toFixed(1), z: +pv.pos.z.toFixed(1) } : null };
  });
  console.log('night cops', JSON.stringify(st));
  await freeze();
  if (st.cs.length) {
    const c = st.cs[0];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    // honest tailing distance, plus a tight rear crop for the taillight pads
    await snap('cop_night_tail', [c.x - fx * 11 + 3, 1.8, c.z - fz * 11 + 2], [c.x, 1.0, c.z]);
    await snap('cop_night_rear', [c.x - fx * 4.5 + 1.2, 1.5, c.z - fz * 4.5 + 0.8], [c.x, 0.9, c.z]);
    // 3/4 to catch the light bar mid-flap (frozen phase — harness-limited)
    await snap('cop_night_34', [c.x - fx * 7 + 4.5, 1.7, c.z - fz * 7 + 3.5], [c.x, 1.1, c.z]);
  }
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
