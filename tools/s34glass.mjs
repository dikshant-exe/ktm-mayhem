import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4263;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSERR', m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const census = await page.evaluate(() => {
  const g = window.__game;
  let glass = 0, total = 0;
  for (const v of g.vehicles.vehicles) {
    if (v.kind === 'scooter' || v.kind === 'tempo') continue;
    total++;
    if (v.mesh.getObjectByName('merged-glass')) glass++;
  }
  return { glass, total };
});
console.log('glass census', JSON.stringify(census));
// line up 3 real fleet cars close-up
const cars = await page.evaluate(() => {
  const g = window.__game;
  const list = g.vehicles.vehicles.filter(v => v.kind === 'car' && !v.wrecked).slice(0, 3);
  return list.map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2) }));
});
for (let i = 0; i < cars.length; i++) {
  const c = cars[i];
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(40, 16 / 9, 0.3, 4000);
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [[c.x + 6, 2.2, c.z + 4], [c.x, 0.8, c.z]]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s34_fleet${i}.png` });
}
console.log('shots done');
await browser.close(); server.kill(); process.exit(0);
