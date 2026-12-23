// s49 ruler test: drop known-size red bars (1m and 2m) on the plaza brick,
// render top-down at 20m, measure pixel lengths -> px/m calibration AND
// brick scale in the same frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4317;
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
  window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const g = window.__game;
  const T = g.THREE;
  const mk = (len, y, x, z, color) => {
    const m = new T.Mesh(new T.BoxGeometry(len, 0.3, 0.8), new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z); g.scene.add(m); return m;
  };
  mk(2, 0.15, -55, -52, 0xff0000);  // 2m bar on plaza brick
  mk(1, 0.15, -55, -54, 0xff00ff);  // 1m bar
  mk(1, 0.15, -55, -56, 0x00ff00);  // another 1m
  g.camera.position.set(-55, 20, -54);
  g.camera.lookAt(-55, 0, -54.001);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s49_ruler.png' });
console.log('shot ruler');
await browser.close();
server.kill();
