// s18 shadow probe v3: low sun (0.32), street canyon pose. True A/B with
// material recompile: sun.castShadow=false + needsUpdate on all materials.
// Diff the road region: how much do shadows actually darken the street?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4181', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4181/?time=0.32', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const render = () => page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(0, 2.5, -60);
  cam.lookAt(0, 3, 60);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
const shoot = async (name) => {
  await render();
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s18s3_${name}.png` });
  console.log('shot', name);
};

await shoot('base');
// shadows off, with full recompile
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.sun.castShadow = false;
  g.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
});
await shoot('noshadow');
console.log('done');
await browser.close(); server.kill(); process.exit(0);
