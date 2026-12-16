// Frozen-frame aerial of the temple-square plaza at noon + ray probe above
// the stupa to find what casts the giant dark diamond seen at street level.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const info = await page.evaluate(() => {
  const g = window.__game;
  // What sits above the stupa? Ray from stupa top upward.
  const ray = new (g.scene.children[0].constructor.prototype.raycast.constructor.name === 'Ray' ? Object : Object)();
  const R = g.scene; // just traverse for meshes whose bbox encloses the column
  const hits = [];
  const px = 23, pz = 23;
  R.traverse(m => {
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    m.updateMatrixWorld(true);
    const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if (px >= b.min.x && px <= b.max.x && pz >= b.min.z && pz <= b.max.z && b.max.y > 8) {
      hits.push({ name: m.name || m.type, parent: m.parent?.name || m.parent?.type, min: b.min, max: b.max, castShadow: m.castShadow });
    }
  });
  return hits.slice(0, 40);
});
console.log(JSON.stringify(info, null, 1));
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 3000);
  cam.position.set(23, 150, 23.01);
  cam.up.set(0, 0, -1);
  cam.lookAt(23, 0, 23);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/plaza_top.png' });
await browser.close(); server.kill(); process.exit(0);
