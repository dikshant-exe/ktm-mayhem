// s34j: decisive A/B inside the live game — render (1) the raw template
// A.cars.sedan with original materials, (2) cloneCar('sedan',4.4,red) output.
// Whichever loses colour/glass localizes the bug.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4260;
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

async function snap(name) {
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s34_${name}.png` });
  console.log('shot', name);
}
async function renderObj(obj) {
  await page.evaluate((uuid) => {
    const g = window.__game;
    const scene = new g.THREE.Scene();
    scene.add(new g.THREE.HemisphereLight(0xffffff, 0x888899, 1.8));
    const d = new g.THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 7, 5); scene.add(d);
    const o = g.assets.scene.getObjectByProperty('uuid', uuid) || null;
    // rebuild from stored object reference instead
  }, []);
}
const setup = await page.evaluate(() => {
  const g = window.__game;
  const scene = new g.THREE.Scene();
  scene.add(new g.THREE.HemisphereLight(0xffffff, 0x888899, 1.8));
  const d = new g.THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 7, 5); scene.add(d);
  const raw = g.assets.cars['sedan'].clone(true);
  const baked = g.assets.cloneCar('sedan', 4.4, 0x99392e).scene;
  raw.position.x = -2.5; baked.position.x = 2.5;
  scene.add(raw, baked);
  window.__abScene = scene;
  const cam = new g.camera.constructor(35, 16 / 9, 0.1, 100);
  cam.position.set(0, 2.2, 8); cam.lookAt(0, 0.6, 0); cam.updateMatrixWorld(true);
  g.renderer.render(scene, cam);
  return 'ok';
});
console.log(setup);
await snap('ab_car');
await browser.close();
server.kill();
process.exit(0);
