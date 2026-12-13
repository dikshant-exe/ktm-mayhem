// Isolate one cloud sprite; test with map vs without map.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
// Hide everything except one cloud against the sky; aim camera at it.
await page.evaluate((mode) => {
  const scene = window.__game.scene;
  let dome = null, cloud = null, n = 0;
  scene.traverse((o) => {
    if (o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 420) {
      dome = o;
      o.children.forEach((c) => {
        if (c.isSprite) { n++; if (!cloud) cloud = c; c.visible = false; }
      });
    }
  });
  cloud.visible = true;
  cloud.material.opacity = 1.0;
  if (mode === 'nomap') cloud.material.map = null;
  // Put the cloud right in front of the camera, huge
  const cam = window.__game.camera;
  cam.getWorldDirection(window.__game.scene.userData._dir || (window.__game.scene.userData._dir = new (Object.getPrototypeOf(cam.position).constructor)()));
  const dir = window.__game.scene.userData._dir;
  cloud.position.copy(cam.position).addScaledVector(dir, 50).add(new cam.position.constructor(0, 10, 0));
  cloud.scale.set(30, 12, 1);
  // hide dome+ridges so the sprite is against plain sky
  dome.visible = false;
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.fog === false && !o.isSprite) o.visible = false; });
}, process.argv[2] || "map");
await page.waitForTimeout(300);
await page.screenshot({ path: `shots/probe3_${mode}.png` });
await browser.close();
server.kill();
process.exit(0);
