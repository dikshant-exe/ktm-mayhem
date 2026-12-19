// s22 plaza grazing-angle probe: hide plaza layers one at a time, shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4195', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4195/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const VARIANTS = [
  ['all', () => {}],
  ['no_wear', () => { window.__game.scene.traverse(m => { if (m.material?.transparent && m.material.depthWrite === false && m.geometry?.type === 'PlaneGeometry') m.visible = false; }); }],
  ['no_kora', () => { window.__game.scene.traverse(m => { if (m.geometry?.type === 'RingGeometry') m.visible = false; }); }],
];
for (const [tag, fn] of VARIANTS) {
  await page.evaluate(fn);
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(23, 1.8, 23);
    cam.lookAt(23 - 900, 40, 23);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s22_plaza_${tag}.png` });
  console.log('shot', tag);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
