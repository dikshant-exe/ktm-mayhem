// s34c: the parked cars read window-less in the s34 shots. Line up 5 cars
// side-on, print each model name + glass classification, judge the crops.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4252;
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
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

const cars = await page.evaluate(() => {
  const g = window.__game;
  const list = g.vehicles.vehicles.filter(v => (v.kind === 'car' || v.kind === 'micro') && !v.wrecked).slice(0, 6);
  return list.map(v => {
    v.mesh.updateMatrixWorld(true);
    const box = new g.THREE.Box3().setFromObject(v.mesh);
    const c = box.getCenter(new g.THREE.Vector3());
    return { kind: v.kind, name: v.mesh.userData.carName || v.spec?.label, x: +c.x.toFixed(1), y: +c.y.toFixed(1), z: +c.z.toFixed(1), paint: v.mesh.userData.paint?.color?.getHexString() };
  });
});
console.log(JSON.stringify(cars, null, 1));
for (let i = 0; i < cars.length; i++) {
  const c = cars[i];
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(40, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [[c.x + 7, c.y + 1.2, c.z], [c.x, c.y - 0.3, c.z]]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s34_car${i}_${c.kind}_${c.name || 'na'}.png` });
  console.log('shot', i, c.kind, c.name, 'paint', c.paint);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
