// s62: composed micro fleet — geometry census + evidence shots.
// Force each micro name via seeded Math.random, spawn parked, measure.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4423;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.dayNight.time = 0.5;
  window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  // seeded pick: floor(((i+0.5)/5)*5) = i  (MICRO_MODELS index)
  const real = Math.random;
  window.__forceMicro = (i) => { Math.random = () => { Math.random = real; return (i + 0.5) / 5; }; };
  window.__unforce = () => { Math.random = real; };
});

const census = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const names = ['van', 'delivery', 'truck', 'garbage-truck', 'ambulance'];
  const out = [];
  const spawned = [];
  names.forEach((name, i) => {
    window.__forceMicro(i);
    const v = window.__spawnKind('micro');
    window.__unforce();
    const grp = v.mesh;
    const got = grp.userData.carName;
    const b3 = new T.Box3().setFromObject(grp);
    const size = b3.getSize(new T.Vector3());
    let wheelCount = 0, wheelDia = 0, wheelMinX = 0, wheelMinY = 0;
    grp.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) {
        if (p.name && String(p.name).startsWith('wheel-')) {
          const wb = new T.Box3().setFromObject(o);
          const ws = wb.getSize(new T.Vector3());
          wheelCount++;
          wheelDia = Math.max(wheelDia, ws.y);
          wheelMinX = Math.max(wheelMinX, Math.abs((wb.min.x + wb.max.x) / 2));
          wheelMinY = Math.min(wheelMinY, wb.min.y);
          break;
        }
      }
    });
    // driver head clearance via the game's own probe conventions
    let headY = -99;
    if (v.driver) {
      grp.updateMatrixWorld(true);
      const db = new T.Box3().setFromObject(v.driver);
      headY = db.max.y;
    }
    out.push({
      name, got, size: [+size.x.toFixed(2), +size.y.toFixed(2), +size.z.toFixed(2)],
      wheelCount, wheelDia: +wheelDia.toFixed(2), wheelMinX: +wheelMinX.toFixed(2),
      headClear: +(b3.max.y - headY).toFixed(2),
    });
    spawned.push(v);
  });
  window.__censusCars = spawned;
  return out;
});
console.log(JSON.stringify(census, null, 1));

async function snap(name, px, py, pz, tx, ty, tz, fov = 42) {
  await page.evaluate(([px, py, pz, tx, ty, tz, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
    cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz);
    cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [px, py, pz, tx, ty, tz, fov]);
  await page.screenshot({ path: `shots/s62micro_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

// Park the census cars in a lineup on the x=0 road, angled 3/4.
await page.evaluate(() => {
  const cars = window.__censusCars;
  cars.forEach((v, i) => {
    v.pos.set(-14 + i * 6.2, 0, 0);
    v.heading = 0.55;
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.55, 0);
    v.mode = 'parked';
  });
});
// s61's proven empty-road lineup pose (arbitrary corner poses get engulfed)
await snap('lineup', 6, 3.6, 26, -6, 0.9, 2, 42);
for (let i = 0; i < 5; i++) {
  await snap(`close${i}`, -14 + i * 6.2 - 2.6, 1.5, 9.5, -14 + i * 6.2, 0.8, 0, 50);
}
// driver census: every micro in the live traffic must have head under roof
const drv = await page.evaluate(() => window.__driverProbe().filter(d => d.above > 0.02));
console.log('driver-above-roof:', JSON.stringify(drv));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
