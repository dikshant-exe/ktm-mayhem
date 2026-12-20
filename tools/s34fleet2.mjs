import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4264;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
// teleport one vehicle of each interesting kind to the empty straight road
const lineup = await page.evaluate(() => {
  const g = window.__game;
  const want = ['micro', 'police', 'car', 'car', 'car', 'car'];
  const picked = [];
  for (const kind of want) {
    const v = g.vehicles.vehicles.find(v => v.kind === kind && !picked.includes(v) && !v.wrecked);
    if (v) picked.push(v);
  }
  return picked.map((v, i) => {
    v.pos.set(-15 + i * 7, 0, 0);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.35, 0);
    v.mode = 'parked';
    return { i, kind: v.kind, name: v.mesh.userData.carName };
  });
});
console.log(JSON.stringify(lineup));
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
  cam.position.set(9.5, 4.5, 20); cam.lookAt(0, 0.9, -3); cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s34_lineup_day.png' });
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.94; g.dayNight.loadshedding = false;
  for (let i = 0; i < 6; i++) window.__stepOnce(1 / 30);
  const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
  cam.position.set(9.5, 4.5, 20); cam.lookAt(0, 0.9, -3); cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s34_lineup_night.png' });
console.log('done');
await browser.close(); server.kill(); process.exit(0);
