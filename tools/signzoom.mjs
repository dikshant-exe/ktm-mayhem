import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6);
  // Clone one sign plane and hold it right in front of the camera
  let sign = null;
  g.scene.traverse(o => {
    if (!sign && o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.map && o.geometry.type === 'PlaneGeometry') sign = o;
  });
  if (sign) {
    const c = g.camera;
    sign.position.copy(c.position).add(new (sign.position.constructor)(0, 0, -3));
    // face the camera
    sign.lookAt(c.position);
    window.__signInfo = { map: !!sign.material.map, img: sign.material.map.image.width + 'x' + sign.material.map.image.height, color: sign.material.color.getHexString() };
  }
});
await page.waitForTimeout(500);
const info = await page.evaluate(() => window.__signInfo);
console.log('SIGN:', JSON.stringify(info));
await page.screenshot({ path: 'shots/signzoom.png' });
await browser.close(); server.kill(); process.exit(0);
