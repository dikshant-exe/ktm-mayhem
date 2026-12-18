// s18 shadow probe v2: tweak FIRST, render AFTER, then shoot. Uniform-only
// tweaks (normalBias, sun.intensity, shadow.radius) so no recompile issues.
// Also one true "no shadows" test: move the sun directly overhead-ish along
// the view axis so shadows fall AWAY behind buildings (geometry-free diff).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4179/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const shot = async (name, tweak) => {
  await page.evaluate(tweak);
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(48, 6, 48);
    cam.lookAt(10, 2, 10);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s18s2_${name}.png` });
  console.log('shot', name);
};

await shot('base', () => {});
await shot('nb005', () => { window.__game.dayNight.sun.shadow.normalBias = 0.05; });
await shot('nb0', () => { window.__game.dayNight.sun.shadow.normalBias = 0.0; });
await shot('sunx2', () => {
  window.__game.dayNight.sun.shadow.normalBias = 0.6;
  window.__game.dayNight.sun.intensity *= 2.2;
});
console.log('done');
await browser.close(); server.kill(); process.exit(0);
