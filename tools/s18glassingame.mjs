import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4201', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4201/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(200);
// clone a taxi + a sedan with fixed paints, park them in front of a camera
await page.evaluate(() => {
  const g = window.__game;
  const mk = (name, paint, x, z, ry) => {
    const built = g.assets.cloneCar(name, 4.4, paint);
    built.scene.position.set(x, 0, z);
    built.scene.rotation.y = ry;
    g.scene.add(built.scene);
    return built;
  };
  mk('taxi', 0xffd400, 20, 38, 0.4);
  mk('sedan', 0xcc4433, 24, 38, -0.2);
  const cam = new (g.camera.constructor)(50, 16 / 9, 0.3, 500);
  cam.position.set(22, 1.7, 46);
  cam.lookAt(22, 1.0, 38);
  cam.updateMatrixWorld(true);
  window.__cam = cam;
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/s18glass_ingame.png' });
console.log('shot');
await browser.close(); server.kill(); process.exit(0);
