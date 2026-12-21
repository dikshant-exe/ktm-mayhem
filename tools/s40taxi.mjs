// s40 taxi topper macro, aimed by the sign's real world position (the s39
// lesson: aim at the mesh, not at guessed coordinates).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4293;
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
async function snap(name, from, to, fov = 40) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.05, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s40t_${name}.png` });
  console.log('shot', name);
}

// isolated taxi at origin, end faces toward +z (rotation 0)
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    let t = null;
    for (let i = 0; i < 120 && !t; i++) {
      const v = new (g.vehicles.vehicles[0].constructor)('car', 'parked');
      if (v.mesh.userData.carName === 'taxi' && !v.wrecked) t = v;
      else v.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (!t) return null;
    g.vehicles.add(t);
    t.pos.set(0, 0, 24); t.mesh.position.copy(t.pos); t.mesh.rotation.set(0, 0, 0);
    for (const v of g.vehicles.vehicles) {
      if (v === t || v.kind === 'scooter') continue;
      if (Math.abs(v.pos.x) < 60 && Math.abs(v.pos.z) < 60) { v.pos.set(140, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
    t.mesh.updateMatrixWorld(true);
    let sign = null;
    t.mesh.traverse(o => { if (o.isMesh && o.material && Array.isArray(o.material) && o.material.length === 6) sign = o; });
    if (!sign) return null;
    const wp = new g.THREE.Vector3(); sign.getWorldPosition(wp);
    const wq = new g.THREE.Quaternion(); sign.getWorldQuaternion(wq);
    const s = new g.THREE.Vector3(); sign.getWorldScale(s);
    return { wp: wp.toArray(), s: s.x, top: wp.y };
  });
  console.log('sign', JSON.stringify(info));
  await freeze();
  if (info) {
    const [sx, sy, sz] = info.wp;
    // end face normal is car +z (taxi faces +z? ends got faceEnd on pz/nz)
    await snap('end_face_day', [sx + 0.25, sy + 0.12, sz + 1.5], [sx, sy, sz], 34);
    await snap('end_face_high', [sx + 0.9, sy + 0.75, sz + 1.7], [sx, sy, sz], 34);
    await snap('side_face_day', [sx + 1.6, sy + 0.1, sz - 0.25], [sx, sy, sz], 34);
  }
}
// night emissive check
await load('?time=0.92');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    const t = g.vehicles.vehicles.find(v => v.mesh.userData.carName === 'taxi' && !v.wrecked);
    if (!t) return null;
    t.pos.set(0, 0, 24); t.mesh.position.copy(t.pos); t.mesh.rotation.set(0, 0, 0);
    for (const v of g.vehicles.vehicles) {
      if (v === t || v.kind === 'scooter') continue;
      if (Math.abs(v.pos.x) < 60 && Math.abs(v.pos.z) < 60) { v.pos.set(140, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
    t.mesh.updateMatrixWorld(true);
    let sign = null;
    t.mesh.traverse(o => { if (o.isMesh && o.material && Array.isArray(o.material) && o.material.length === 6) sign = o; });
    if (!sign) return null;
    const wp = new g.THREE.Vector3(); sign.getWorldPosition(wp);
    return { wp: wp.toArray() };
  });
  await freeze();
  if (info) await snap('side_face_night', [info.wp[0] + 1.6, info.wp[1] + 0.1, info.wp[2] - 0.25], info.wp, 34);
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
