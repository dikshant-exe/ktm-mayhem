// s25 aerial sweep: find the grey slab w/ red roof + any other toy-tells
// from the air. 4 quadrant aerials at 120m.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4221', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4221/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const quads = [
  ['nw', -120, -120], ['ne', 120, -120], ['sw', -120, 120], ['se', 120, 120], ['center', 0, 0],
];
for (const [name, x, z] of quads) {
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(x * 0.55, 120, z * 0.55 + 0.01);
    cam.lookAt(x, 0, z);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [x, z]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s25_aerial_${name}.png` });
  console.log('shot', name);
}
await browser.close(); server.kill(); process.exit(0);
