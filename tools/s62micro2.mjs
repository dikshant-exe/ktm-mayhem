// s62b: wheel material + cab glass diagnostic + sun-side lineup re-shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4424;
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
  const real = Math.random;
  window.__forceMicro = (i) => { Math.random = () => { Math.random = real; return (i + 0.5) / 5; }; };
  window.__unforce = () => { Math.random = real; };
});

const diag = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  // garbage truck (idx 3): dump front-of-cab meshes + one wheel's materials
  window.__forceMicro(3);
  const v = window.__spawnKind('micro');
  window.__unforce();
  const grp = v.mesh;
  grp.updateMatrixWorld(true);
  const out = { name: grp.userData.carName, meshes: [] };
  const b3 = new T.Box3().setFromObject(grp);
  out.size = b3.getSize(new T.Vector3()).toArray().map(n => +n.toFixed(2));
  grp.traverse((o) => {
    if (!o.isMesh) return;
    const wb = new T.Box3().setFromObject(o);
    const c = wb.getCenter(new T.Vector3());
    // only meshes near the cab front (z > 1.2) or wheels
    let isWheel = false;
    for (let p = o; p; p = p.parent) if (p.name && String(p.name).startsWith('wheel-')) isWheel = true;
    if (c.z > 1.2 || isWheel) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      out.meshes.push({
        geo: o.geometry.type, wheel: isWheel,
        pos: [c.x, c.y, c.z].map(n => +n.toFixed(2)),
        size: wb.getSize(new T.Vector3()).toArray().map(n => +n.toFixed(2)),
        mat: mats.map(m => ({ color: m.color && '#' + m.color.getHexString(), map: m.map ? (m.map.image ? `${m.map.image.width}x${m.map.image.height}` : 'canvas') : null, name: m.name })),
      });
    }
  });
  return out;
});
console.log(JSON.stringify(diag, null, 1));

async function snap(name, px, py, pz, tx, ty, tz, fov = 42) {
  await page.evaluate(([px, py, pz, tx, ty, tz, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
    cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz);
    cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [px, py, pz, tx, ty, tz, fov]);
  await page.screenshot({ path: `shots/s62b_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

// row on the proven empty z=0 road line, clear of the x=-16 stall corner
await page.evaluate(() => {
  const names = ['van', 'delivery', 'truck', 'garbage-truck', 'ambulance'];
  const cars = [];
  names.forEach((name, i) => {
    window.__forceMicro(i);
    const v = window.__spawnKind('micro');
    window.__unforce();
    v.pos.set(-10 + i * 5.6, 0, 0);
    v.heading = 0.35;
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.35, 0);
    v.mode = 'parked';
    cars.push(v);
  });
  window.__row2 = cars;
});
await snap('row_front', 4, 3.0, 16, -6, 0.9, -2, 44);
const xs = [-10, -4.4, 1.2, 6.8, 12.4];
for (let i = 0; i < 5; i++) {
  await snap(`close${i}`, xs[i] - 2.0, 1.5, 5.6, xs[i] + 0.3, 0.95, 0, 56);
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
