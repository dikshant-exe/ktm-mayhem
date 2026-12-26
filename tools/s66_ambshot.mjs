// s66: spawn micros until an ambulance rolls, teleport it to the road
// centreline, then flank + three-quarter shots at the requested distance.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4429;
const dist = Number(process.argv[2] || 4);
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
const info = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
  window.__setPaused(true);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  let v = null, name = '';
  for (let i = 0; i < 40; i++) {
    v = window.__spawnKind('micro');
    name = v.mesh.userData.carName;
    if (name === 'ambulance') break;
  }
  if (name !== 'ambulance') return { err: 'no ambulance in ' + i + ' rolls' };
  v.pos.set(0.8, 0, -30);
  v.heading = 0;
  v.mesh.position.set(0.8, 0, -30);
  v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);
  const box = new g.THREE.Box3().setFromObject(v.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  return { x: c.x, y: c.y, z: c.z, h: box.max.y };
});
if (info.err) { console.log('FAIL', info.err); await browser.close(); server.kill(); process.exit(1); }
console.log('ambulance centre', JSON.stringify(info));
const snap = async (path, args) => {
  await page.evaluate(([i, d]) => {
    const g = window.__game;
    const cam = g.camera;
    cam.fov = 40;
    cam.position.set(i.x - d, i.y + 0.4, i.z + d * 0.8);
    cam.lookAt(i.x, i.y + 0.2, i.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [args, dist]);
  await page.waitForTimeout(120);
  await page.screenshot({ path, timeout: 20000 });
  console.log('shot', path);
};
await snap('shots/s66_amb_flank.png', info);
await page.evaluate(([i, d]) => {
  const g = window.__game;
  const cam = g.camera;
  cam.position.set(i.x + d * 0.7, i.y + 0.3, i.z + d);
  cam.lookAt(i.x, i.y + 0.2, i.z);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
}, [info, dist]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s66_amb_threeq.png', timeout: 20000 });
console.log('shot s66_amb_threeq', errors[0] || '');
await browser.close(); server.kill(); process.exit(0);
