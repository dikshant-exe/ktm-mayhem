import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4433;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const t = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
  const p = g.player.pos;
  const list = g.vehicles.vehicles.filter(v => v.kind !== 'scooter')
    .sort((a, b) => a.mesh.position.distanceTo(p) - b.mesh.position.distanceTo(p));
  const v = list[0];
  v.mesh.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(v.mesh);
  const c = b.getCenter(new g.scene.position.constructor());
  const sz = b.getSize(new g.scene.position.constructor());
  return { x: c.x, y: c.y, z: c.z, w: sz.x, kind: v.kind };
});
console.log('nearest veh', JSON.stringify(t));
if (t) {
  await page.evaluate(([t]) => {
    const g = window.__game;
    // camera 2.2m off the flank, low, aimed at the front-left wheel position
    const wx = t.x + t.w / 2 - 0.25, wz = t.z + t.w * 0.28;
    g.camera.position.set(wx + 1.9, 0.62, wz + 1.2);
    g.camera.lookAt(wx, 0.33, wz);
    g.camera.fov = 50;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [t]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s65_wheel_close.png' });
  console.log('shot wheel_close', errors[0] || '');
}
await browser.close(); server.kill(); process.exit(0);
