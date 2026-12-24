// s52 final verify: giver scenes with footprint-LOS-checked cameras
// (the wall-to-wall harness trap killed three earlier rounds).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4328;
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s52f_${name}.png` });
  console.log('shot', name);
}
// clear ALL vehicles near a point
async function clearVehicles(x, z, r = 30) {
  await page.evaluate(([x, z, r]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (v.mode !== 'player' && Math.hypot(v.pos.x - x, v.pos.z - z) < r) { v.pos.x += 150; v.mesh.position.copy(v.pos); }
    }
  }, [x, z, r]);
}
// camera candidates along a direction, first footprint-clear wins
async function losCam(tag, tx, tz, dx, dz, dists = [9, 12, 15, 20, 25]) {
  return page.evaluate(([tx, tz, dx, dz, dists]) => {
    const s = window.__game.story;
    for (const d of dists) {
      const x = tx + dx * d, z = tz + dz * d;
      let ok = true;
      // sample the segment back to the target for blocked cameras
      for (let t = 0.1; t < 1; t += 0.05) {
        const sx = x + (tx - x) * t, sz = z + (tz - z) * t;
        if (s._inObstacle(sx, sz, 1.2)) { ok = false; break; }
      }
      if (ok) return { x, z, d };
    }
    return { x: tx + dx * dists[0], z: tz + dz * dists[0], d: dists[0] };
  }, [tx, tz, dx, dz, dists]);
}
async function gotoChapter(idx) {
  return page.evaluate(([idx]) => {
    const s = window.__game.story;
    s.idx = idx; s.state = 'to-giver'; s._placeGiver();
    s.markerGoal.visible = false;
    const sp = s.markerGiver.position, gm = s._giverModel;
    return { spot: { x: sp.x, z: sp.z }, giver: gm ? { x: gm.position.x, z: gm.position.z } : null };
  }, [idx]);
}
async function giverBatch(tag, time) {
  await load(`?time=${time}`);
  const info = await gotoChapter(0);
  console.log(tag, JSON.stringify(info));
  await clearVehicles(info.spot.x, info.spot.z);
  await freeze();
  const near = (v) => Math.round(v / 46) * 46;
  const dirZ = Math.sign(info.spot.z - near(info.spot.z)) || 1;
  // north/south road approach — camera INSIDE the road corridor
  const c1 = await losCam(tag, info.spot.x, info.spot.z, 0, dirZ, [8, 11, 14]);
  await snap(`${tag}_road`, [c1.x, 2.1, c1.z], [info.spot.x, 1.4, info.spot.z], 55);
  // giver close-up from the road side
  if (info.giver) {
    const gdx = info.giver.x - info.spot.x, gdz = info.giver.z - info.spot.z;
    const n = Math.hypot(gdx, gdz) || 1;
    const c2 = await losCam(tag, info.giver.x, info.giver.z, gdx / n, gdz / n, [4.5, 6, 8, 11]);
    await snap(`${tag}_close`, [c2.x, 1.8, c2.z], [info.giver.x, 1.3, info.giver.z], 50);
  }
  await thaw();
  return info;
}
// Baa day (from the previously-blocked north approach)
await giverBatch('baa_day', 0.5);
// Baa night
await giverBatch('baa_night', 0.93);
// Ratna day (footpath-standing + facing check)
{
  await load('?time=0.5');
  const info = await page.evaluate(() => {
    const s = window.__game.story;
    s.idx = 1; s.state = 'to-giver'; s._placeGiver();
    s.markerGoal.visible = false;
    const sp = s.markerGiver.position, gm = s._giverModel;
    return { spot: { x: sp.x, z: sp.z }, giver: gm ? { x: gm.position.x, z: gm.position.z } : null };
  });
  console.log('ratna', JSON.stringify(info));
  await clearVehicles(info.spot.x, info.spot.z);
  await freeze();
  if (info.giver) {
    const gdx = info.giver.x - info.spot.x, gdz = info.giver.z - info.spot.z;
    const n = Math.hypot(gdx, gdz) || 1;
    const c2 = await losCam('ratna', info.giver.x, info.giver.z, gdx / n, gdz / n, [4.5, 6, 8, 11]);
    await snap('ratna_close', [c2.x, 1.8, c2.z], [info.giver.x, 1.3, info.giver.z], 50);
  }
  await thaw();
}
// Lakpa day close-up (beam-wash regression)
{
  await load('?time=0.5');
  const info = await page.evaluate(() => {
    const s = window.__game.story;
    s.idx = 2; s.state = 'to-giver'; s._placeGiver();
    s.markerGoal.visible = false;
    const sp = s.markerGiver.position, gm = s._giverModel;
    return { spot: { x: sp.x, z: sp.z }, giver: gm ? { x: gm.position.x, z: gm.position.z } : null };
  });
  console.log('lakpa', JSON.stringify(info));
  await clearVehicles(info.spot.x, info.spot.z);
  await freeze();
  const gdx = info.giver.x - info.spot.x, gdz = info.giver.z - info.spot.z;
  const n = Math.hypot(gdx, gdz) || 1;
  const c2 = await losCam('lakpa', info.giver.x, info.giver.z, gdx / n, gdz / n, [4.5, 6, 8, 11]);
  await snap('lakpa_close', [c2.x, 1.8, c2.z], [info.giver.x, 1.3, info.giver.z], 50);
  await thaw();
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
