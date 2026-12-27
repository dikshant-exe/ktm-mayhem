// s73: bisect on a REAL spawned ambulance (builder-added driver/lights/pod)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4499;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000, polling: 1000 });
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  // spawn one real ambulance, parked away from buildings
  let v = null;
  for (let i = 0; i < 20 && !v; i++) {
    const c = window.__spawnKind('micro');
    if (c.mesh.userData.carName === 'ambulance') v = c;
  }
  window.__ambu = v;
  if (!v) return;
  v.parkAt(new g.THREE.Vector3(48.5, 0, -2), 0);
  v.mesh.updateMatrixWorld(true);
});

const variants = ['full', 'noDriver', 'noPod', 'noLights'];
for (const variant of variants) {
  await page.evaluate((variant) => {
    const g = window.__game;
    const v = window.__ambu;
    if (!v) return;
    // reset visibility
    v.mesh.traverse((o) => { o.visible = true; });
    if (variant === 'noDriver' && v.driver) v.driver.visible = false;
    if (variant === 'noPod') {
      v.mesh.traverse((o) => {
        if (o.isMesh && !o.userData.keep && !o.name.startsWith('Ambulance') && !o.name.startsWith('wheel')) {
          const geo = o.geometry;
          if (geo && geo.parameters && geo.parameters.width === 1.16) o.visible = false;
          // pod/lens slabs: identify by material color e9e7e1/8a1414/14306a
          const c = o.material && o.material.color;
          if (c && (c.getHexString() === 'e9e7e1' || c.getHexString() === '8a1414' || c.getHexString() === '14306a')) o.visible = false;
        }
      });
    }
    if (variant === 'noLights' && v.headlight) {
      // hide lens slabs added by addVehicleLights: small meshes at front/back
      v.mesh.traverse((o) => {
        if (o.isMesh && o.geometry && o.geometry.parameters) {
          const p = o.geometry.parameters;
          if (p.width < 0.5 && p.height < 0.3) o.visible = false;
        }
      });
    }
    const w = new g.THREE.Vector3();
    v.mesh.getWorldPosition(w);
    const cam = g.camera;
    cam.position.set(w.x + 2.2, w.y + 1.6, w.z + 4.8);
    cam.lookAt(w.x, w.y + 1.2, w.z);
    cam.fov = 45;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, variant);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s73_ambu2_${variant}.png`, timeout: 60000 });
  console.log('shot', variant);
}
await browser.close(); server.kill(); process.exit(0);
