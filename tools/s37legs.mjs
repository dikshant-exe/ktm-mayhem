// s37 legs test: cruiser side view with ALL peds/dogs removed.
// If legs still show under the body, it's the seated driver clipping.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4276;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const g = window.__game;
  // remove every ped and dog from the scene
  for (const p of g.peds.peds) g.scene.remove(p.mesh);
  g.peds.peds.length = 0;
  for (const d of g.peds.dogs) g.scene.remove(d.model);
  g.peds.dogs.length = 0;
  // also clear traffic so nothing wanders in
  const list = g.vehicles.vehicles;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i] !== g.vehicles.playerVehicle && list[i].kind !== 'police') { g.scene.remove(list[i].mesh); list.splice(i, 1); }
  }
  g.police.addCrime(1.4);
  for (let i = 0; i < 60; i++) window.__stepOnce(1 / 30);
  const v = g.police.cruisers[0];
  v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos);
  v.mesh.rotation.set(0, Math.PI / 2, 0); // pure side view
  v.speed = 0; v.mode = 'parked'; v.braking = false;
  // report the seated driver's actual posed bottom
  const drv = v.mesh.children.find(o => o.name && o.name.includes('Sitting'));
  return { driver: drv ? drv.name : null, peds: g.peds.peds.length };
});
console.log(info);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(38, 16 / 9, 0.1, 4000);
  cam.position.set(6.5, 0.7, 20);
  cam.lookAt(0, 0.75, 20);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s37l_side_nopeds.png' });
console.log('shot s37l_side_nopeds');
await browser.close();
server.kill();
process.exit(0);
