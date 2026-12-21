// s42 verify: pagoda struts/windows/brick/night + parked taxi topper glow
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4296;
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
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s42v_${name}.png` });
  console.log('shot', name);
}
const TX = -69, TZ = -69;
await load('?time=0.5');
{
  await freeze();
  await page.evaluate(([tx, tz]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (v.kind === 'scooter') continue;
      if (Math.hypot(v.pos.x - tx, v.pos.z - tz) < 30) { v.pos.set(150, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
  }, [TX, TZ]);
  await snap('pagoda_34', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  await snap('pagoda_front', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  await snap('pagoda_detail', [TX + 3.5, 1.9, TZ + 10], [TX, 2.6, TZ + 1], 48);
  await snap('pagoda_tiers', [TX - 12, 12, TZ + 14], [TX, 8.5, TZ], 50);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('pagoda_night', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  await snap('pagoda_front_night', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  await thaw();
}
// parked taxi topper at a road centre
await load('?time=0.93');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    let veh = null;
    for (let t = 0; t < 90 && !veh; t++) {
      const v = new (g.vehicles.vehicles[0].constructor)('car', 'parked');
      if (v.mesh.userData.carName === 'taxi' && !v.wrecked) veh = v;
      else v.mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (!veh) return { have: false };
    g.vehicles.add(veh);
    veh.pos.set(0, 0, 30); veh.mesh.position.copy(veh.pos);
    veh.mesh.rotation.set(0, 0, 0); veh.mode = 'parked';
    let top = 0;
    veh.mesh.updateMatrixWorld(true);
    veh.mesh.traverse(o => { if (o.isMesh && o.userData.keep) top = Math.max(top, o.getWorldPosition(new g.THREE.Vector3()).y); });
    return { have: true, top };
  });
  console.log('taxi', JSON.stringify(info));
  await freeze();
  if (info.have) {
    await snap('taxi_sign_night', [0.9, info.top + 0.15, 32.6], [0, info.top, 30], 40);
    await snap('taxi_sign_night_wide', [1.8, 2.6, 34.5], [0, 1.6, 30], 50);
  }
  await thaw();
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
