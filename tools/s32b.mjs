// s32b verification batch:
//   A. fast InstancedMesh census (no raycasts) -> identify real trees -> close shots
//   B. market stall BACK panel after the tarp fix (day + night via ?time=)
//   C. drift skid smoke, deterministic emit + manual billboard orientation
//   D. big micro vehicles (ambulance/garbage/truck/delivery) close-up
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4247;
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
  await page.screenshot({ path: `shots/s32b_${name}.png` });
  console.log('shot', name);
}

// ---------- A. census + trees ----------
await load('?time=0.5');
{
  const census = await page.evaluate(() => {
    const g = window.__game;
    const out = [];
    g.scene.traverse((o) => {
      if (!o.isInstancedMesh) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      const m = new g.THREE.Matrix4(); o.getMatrixAt(0, m);
      const p = new g.THREE.Vector3(); m.decompose(p, new g.THREE.Quaternion(), new g.THREE.Vector3());
      out.push({ count: o.count, h: +(bb.max.y - bb.min.y).toFixed(1), textured: !!o.material.map, color: o.material?.color?.getHexString?.() || '', x: +p.x.toFixed(0), z: +p.z.toFixed(0) });
    });
    return out;
  });
  console.log('census', JSON.stringify(census));
  // trees: textured material (Quaternius GLB) or tall geometry
  const treeSpot = await page.evaluate(() => {
    const g = window.__game;
    let best = null;
    g.scene.traverse((o) => {
      if (!o.isInstancedMesh || o.count < 4) return;
      if (!o.material.map) return; // trees are the only textured instanced mesh
      o.geometry.computeBoundingBox();
      const h = o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y;
      if (h < 3) return;
      for (let i = 0; i < Math.min(o.count, 300); i++) {
        const m = new g.THREE.Matrix4(); o.getMatrixAt(i, m);
        const p = new g.THREE.Vector3(); m.decompose(p, new g.THREE.Quaternion(), new g.THREE.Vector3());
        // prefer a tree near a road line so the camera vantage is legal
        const onRoad = (v) => Math.abs(v - Math.round(v / 46) * 46) < 5;
        if (onRoad(p.x) || onRoad(p.z)) { best = [+p.x.toFixed(1), +p.z.toFixed(1)]; return; }
        if (!best) best = [+p.x.toFixed(1), +p.z.toFixed(1)];
      }
    });
    return best;
  });
  console.log('tree', JSON.stringify(treeSpot));
  if (treeSpot) {
    const [x, z] = treeSpot;
    await freeze();
    await snap('tree_day', [x + 7, 2.0, z + 11], [x, 2.8, z]);
    await snap('tree_close', [x + 3.5, 1.7, z + 5.5], [x, 3.4, z]);
    await thaw();
  }
}

// ---------- B. stall back panel (day + night) ----------
{
  const stall = await page.evaluate(() => {
    const g = window.__game;
    const groups = g.market?.groups || [];
    const p = new g.THREE.Vector3();
    groups[2]?.getWorldPosition(p);
    return [p.x, p.z];
  });
  console.log('stall', JSON.stringify(stall));
  const [x, z] = stall;
  await freeze();
  await snap('stall_back_day', [x + 4.5, 1.6, z + 8.5], [x, 1.2, z]);
  await thaw();
}

await load('?time=0.97');
{
  const stall = await page.evaluate(() => {
    const g = window.__game;
    const groups = g.market?.groups || [];
    const p = new g.THREE.Vector3();
    groups[2]?.getWorldPosition(p);
    return [p.x, p.z];
  });
  await page.evaluate(() => { window.__game.dayNight.loadshedding = false; });
  const [x, z] = stall;
  await freeze();
  await snap('stall_back_night', [x + 4.5, 1.6, z + 8.5], [x, 1.2, z]);
  await thaw();
}

// ---------- C. drift skid smoke ----------
await load('?time=0.5');
{
  await freeze();
  await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    const v = g.state.vehicle;
    v.pos.set(0, 0, -60);
    v.heading = Math.PI / 2;   // facing +X
    v.vel.set(13, 0, 0);
    // exactly what updatePlayer emits while drifting
    const fwd = v.forward;
    for (let i = 0; i < 8; i++) {
      const back = fwd.clone().multiplyScalar(-0.8 - i * 1.1).add(v.pos);
      g.smoke.emit(back, v.vel);
    }
    // billboards must face THIS camera (cameraBillboard is loop-internal)
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(-8, 2.6, -51);
    cam.lookAt(2, 0.8, -60);
    cam.updateMatrixWorld(true);
    for (const p of g.smoke.parts) if (p.mesh.visible) p.mesh.quaternion.copy(cam.quaternion);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s32b_drift_smoke.png' });
  console.log('shot drift_smoke');
  await thaw();
}

// ---------- D. big micro vehicles ----------
await load('?time=0.5');
{
  const bigs = await page.evaluate(() => {
    const g = window.__game;
    const out = {};
    for (const v of g.vehicles.vehicles) {
      let model = '';
      v.mesh.traverse((o) => { if (!model && /ambulance|garbage|truck|delivery|van/i.test(o.name || '')) model = o.name; });
      if (model && !out[model]) out[model] = { pos: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)], h: +v.heading.toFixed(2), mode: v.mode };
    }
    return out;
  });
  console.log('bigs', JSON.stringify(bigs));
  await freeze();
  for (const [model, info] of Object.entries(bigs)) {
    const key = model.toLowerCase().includes('ambulance') ? 'ambulance'
      : model.toLowerCase().includes('garbage') ? 'garbage'
      : model.toLowerCase().includes('truck') ? 'truck' : 'other';
    if (key === 'other' && out_reported.other) continue;
    const [x, z, h] = info.pos.concat([info.h]);
    const px = x + Math.cos(h) * 7.5 + Math.sin(h) * 4.5;
    const pz = z - Math.sin(h) * 7.5 + Math.cos(h) * 4.5;
    await snap(`big_${key}_${model.replace(/[^a-z]/gi, '').slice(0, 8)}`, [px, 2.4, pz], [x, 1.3, z]);
  }
  await thaw();
}

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
