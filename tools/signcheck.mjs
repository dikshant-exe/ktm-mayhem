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
});
await page.waitForTimeout(700);
const counts = await page.evaluate(() => {
  let signPlanes = 0, flagged = 0;
  window.__game.scene.traverse(o => {
    if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.map && o.geometry.type === 'PlaneGeometry') {
      o.userData.__sign = true;
      o.visible = false;
      signPlanes++;
    }
  });
  return signPlanes;
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/signcheck_hidden.png' });
console.log('hidden planes:', counts);
await browser.close(); server.kill(); process.exit(0);
