// s61b: judge the wheel-arch pass — s34's proven empty-road lineup pose.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4422;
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
});
const lineup = await page.evaluate(() => {
  const g = window.__game;
  const picked = [];
  const kinds = ['car', 'car', 'car', 'car', 'car', 'micro', 'police', 'car'];
  for (const kind of kinds) {
    const v = g.vehicles.vehicles.find(v => v.kind === kind && !picked.includes(v) && !v.wrecked);
    if (v) picked.push(v);
  }
  return picked.map((v, i) => {
    v.pos.set(-22 + i * 6.5, 0, 0);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.5, 0);
    v.mode = 'parked';
    return { i, kind: v.kind, name: v.mesh.userData.carName };
  });
});
console.log(JSON.stringify(lineup));
async function shoot(name, px, py, pz, tx, ty, tz, fov = 42) {
  await page.evaluate(([px, py, pz, tx, ty, tz, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
    cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz);
    cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [px, py, pz, tx, ty, tz, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s61_${name}.png` });
  console.log('shot', name);
}
await shoot('arch_lineup', 6, 3.6, 26, -6, 0.9, 2);
await shoot('arch_close', 4.4, 1.5, 9.5, -9.5, 0.6, 0, 50);   // sedan 3/4 rear
await shoot('arch_front', -4.0, 1.2, 9.0, -2.5, 0.6, 0, 50);  // head-on wheel faces
await shoot('arch_micro', 13, 1.6, 6.5, 6.5, 0.5, 0, 50);     // van/truck end
// street context re-shot (the s61 offender scene)
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
  cam.position.set(0, 1.7, -8); cam.lookAt(0, 2.2, -70);
  cam.fov = 62; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s61_arch_street.png' });
console.log('shot arch_street');
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
