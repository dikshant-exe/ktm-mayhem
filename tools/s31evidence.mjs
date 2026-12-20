// s31 fresh-eyes batch: PHASE 5 ACTION VISUALS, judged as themselves for the
// first time (they were only ever verified FUNCTIONALLY: chasetest,
// wrecktest, s24rain). Scenes:
//   A. police cruiser mid-chase close-up (never judged visually)
//   B. nakabandi roadblock close-up (4+ stars; never judged visually)
//   C. explosion mid-blast at 2 ages (wrecktest only checked chain logic)
//   D. monsoon rain in a street canyon + wet-road close-up (s24 checked rain
//      streaks in open sky only)
//   E. fireworks over the night plaza (never shot at all)
//   F. carried nits: lamp lens day tint, micro/van rear plate
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4237', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4237/${q}`, { waitUntil: 'load' });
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
  await page.screenshot({ path: `shots/s31_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- A. police cruiser mid-chase ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();                 // drive a car so the chase is real
    g.police.addCrime(3);
    return new Promise(res => {
      const iv = setInterval(() => {
        const c = (g.police.cruisers || []).find(v => Math.hypot(v.pos.x - g.player.pos.x, v.pos.z - g.player.pos.z) < 26);
        if (c) { clearInterval(iv); res({ x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), h: +c.heading.toFixed(2) }); }
      }, 250);
      setTimeout(() => { clearInterval(iv); res(null); }, 30000);
    });
  });
  console.log('cruiser', JSON.stringify(info));
  if (info) {
    await freeze();
    const fx = Math.sin(info.h), fz = Math.cos(info.h);
    // rear-3/4 close, front-3/4 close (lightbar), chase-gameplay angle
    await snap('chase_rear34', [info.x - fx * 7 + 2.6, 1.8, info.z - fz * 7 + 1.6], [info.x, 0.9, info.z]);
    await snap('chase_front34', [info.x + fx * 6.5 + 2.4, 2.4, info.z + fz * 6.5 + 1.5], [info.x, 1.2, info.z]);
    const p = await page.evaluate(() => { const g = window.__game; return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1) }; });
    await snap('chase_wide', [p.x - 13, 3.4, p.z - 13], [(p.x + info.x) / 2, 1.0, (p.z + info.z) / 2]);
    await thaw();
  }
}

// ---------- B. nakabandi roadblock ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    g.police.addCrime(4.6);
    return new Promise(res => {
      const iv = setInterval(() => {
        if (g.police.roadblock) {
          const g2 = g.police.roadblock;
          clearInterval(iv);
          const box = new (g.THREE.Box3)().setFromObject(g2.group);
          const c = box.getCenter(new g.THREE.Vector3());
          res({ x: +c.x.toFixed(1), y: +c.y.toFixed(1), z: +c.z.toFixed(1), vertical: g2.vertical });
        }
      }, 250);
      setTimeout(() => { clearInterval(iv); res(null); }, 40000);
    });
  });
  console.log('roadblock', JSON.stringify(info));
  if (info) {
    await freeze();
    // roadblock spans the road; approach view + side close-up of the barrier
    const vert = info.vertical;
    const ax = vert ? 1 : 0, az = vert ? 0 : 1; // along-road axis
    await snap('rb_approach', [info.x + ax * 14 + (vert ? 2.5 : 0), 2.6, info.z + az * 14 + (vert ? 0 : 2.5)], [info.x, 1.2, info.z]);
    await snap('rb_close', [info.x + ax * 6.5 + az * 4.5, 1.9, info.z + az * 6.5 + ax * 4.5], [info.x, 1.0, info.z]);
    await thaw();
  }
}

// ---------- C. explosion mid-blast ----------
await load('?time=0.5');
{
  const car = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind !== 'scooter');
    return list.slice(0, 5).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind }));
  });
  console.log('blast cars', JSON.stringify(car));
  if (car.length) {
    const c = car[0];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await page.evaluate(([x, z]) => { window.__game.explosions.explode(new (window.__game.THREE.Vector3)(x, 0.8, z), 1.4); }, [c.x, c.z]);
    await page.waitForTimeout(160);   // young blast: fireball + shock ring
    await freeze();
    await snap('blast_young', [c.x - fx * 11 + 4, 2.2, c.z - fz * 11 + 3], [c.x, 1.6, c.z]);
    await thaw();
    await page.waitForTimeout(700);   // mature: smoke column
    await freeze();
    await snap('blast_smoke', [c.x - fx * 13 + 4, 3.0, c.z - fz * 13 + 3], [c.x, 2.5, c.z]);
    await thaw();
    await page.waitForTimeout(2500);  // late: wreck + lingering smoke
    await freeze();
    await snap('blast_late', [c.x - fx * 10 + 3, 2.0, c.z - fz * 10 + 2.5], [c.x, 1.2, c.z]);
    await thaw();
  }
}

// ---------- D. monsoon rain in a canyon ----------
await load('?time=0.45&rain=1');
{
  await page.waitForTimeout(1200);    // let rain ramp
  const p = await page.evaluate(() => {
    const g = window.__game;
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), h: +g.player.heading.toFixed(2) };
  });
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  await freeze();
  // down-street through the rain, and a low close-up of the wet road
  await snap('rain_street', [p.x - fx * 12, 3.0, p.z - fz * 12], [p.x + fx * 30, 2.2, p.z + fz * 30]);
  await snap('rain_road', [p.x - fx * 5 + 2, 1.4, p.z - fz * 5 + 1.2], [p.x + fx * 6, 0.2, p.z + fz * 6]);
  await thaw();
}
await load('?time=0.94&rain=1');
{
  await page.waitForTimeout(1200);
  const p = await page.evaluate(() => {
    const g = window.__game;
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), h: +g.player.heading.toFixed(2) };
  });
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  await freeze();
  await snap('rain_night', [p.x - fx * 12, 3.0, p.z - fz * 12], [p.x + fx * 30, 2.2, p.z + fz * 30]);
  await thaw();
}

// ---------- E. fireworks over the night plaza ----------
await load('?time=0.97');
{
  const p = await page.evaluate(() => {
    const g = window.__game;
    g.fireworks.celebrate(g.focus().pos);
    return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1) };
  });
  await page.waitForTimeout(2600);    // rockets up + at least one burst
  await freeze();
  await snap('fw_plaza', [p.x - 20, 4.5, p.z - 20], [p.x + 6, 26, p.z + 6]);
  await thaw();
  await page.waitForTimeout(1800);
  await freeze();
  await snap('fw_late', [p.x - 24, 5.0, p.z - 18], [p.x + 4, 22, p.z + 4]);
  await thaw();
}

// ---------- F. carried nits ----------
// F1: lamp lens day tint (carried: could run 5% warmer)
await load('?time=0.5');
await freeze();
{
  const lx = 46 + 5 + 0.3, lz = 46 + 5 + 0.3;
  await snap('lamp_day2', [lx + 1.8, 5.2, lz + 1.6], [lx - 0.5, 5.3, lz]);
}
await thaw();
// F2: micro/van rear pentagon plate (carried Kenney quirk)
{
  const van = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && (v.kind === 'micro' || v.kind === 'van'));
    return list.slice(0, 4).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind }));
  });
  console.log('vans', JSON.stringify(van));
  if (van.length) {
    const v = van[0];
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    await snap('van_rear', [v.x - fx * 4.5 + 1.2, 1.6, v.z - fz * 4.5 + 0.8], [v.x, 1.3, v.z]);
    await snap('van_rear_tight', [v.x - fx * 2.6 + 0.7, 1.5, v.z - fz * 2.6 + 0.5], [v.x, 1.2, v.z]);
  }
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
