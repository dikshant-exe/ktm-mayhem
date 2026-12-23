// s49 ruler2: paused-world top-down over the plaza with 1m ruler bars.
// __setPaused(true) freezes the step so the chase camera can't re-grab.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4318;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
await page.evaluate(() => {
  window.__setPaused(true);
  const g = window.__game;
  const T = g.THREE;
  const mk = (w, d, x, z, color) => {
    const m = new T.Mesh(new T.BoxGeometry(w, 0.06, d), new T.MeshBasicMaterial({ color }));
    m.position.set(x, 0.11, z); g.scene.add(m);
  };
  mk(1, 0.4, -55, -60, 0xff0000);  // 1m in X
  mk(0.4, 1, -55, -62, 0xff00ff);  // 1m in Z
  g.camera.position.set(-55, 15, -61);
  g.camera.lookAt(-55, 0, -61.001);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(400);
await page.screenshot({ path: 'shots/s49_ruler2.png' });
console.log('shot ruler2');
await browser.close();
server.kill();
