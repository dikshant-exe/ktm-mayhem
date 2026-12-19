import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4232', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4232/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(900);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const p = await page.evaluate(() => { const c = window.__game.chaiStop.pos; return { x: +c.x.toFixed(1), z: +c.z.toFixed(1) }; });
console.log('chai', JSON.stringify(p));
for (const [i, [ox, oz]] of [[-4.5, -1.5], [-6.5, -4], [-5, -6]].entries()) {
  await page.evaluate(([p, o]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(p.x + o[0], 1.7, p.z + o[1]);
    cam.lookAt(p.x, 1.2, p.z);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [p, [ox, oz]]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24c4_${i}.png` });
  console.log('shot', i, ox, oz);
}
await browser.close(); server.kill(); process.exit(0);
