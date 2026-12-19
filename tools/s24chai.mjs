// s24 chai verify: aim at the chai stall's LIVE position (layout randomizes per load).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4229', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4229/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(900);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const pos = await page.evaluate(() => {
  const c = window.__game.chaiStop;
  return c ? { x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1) } : null;
});
console.log('chai at', JSON.stringify(pos));
async function snap(name, off) {
  await page.evaluate(([p, off]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(p.x + off[0], 1.7, p.z + off[1]);
    cam.lookAt(p.x, 1.2, p.z);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [pos, off]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24c_${name}.png` });
  console.log('shot', name);
}
await snap('back', [-6, 8]);   // NW = behind (open front faces SE)
await snap('side', [-8, -2]);  // W = blind side
await browser.close(); server.kill(); process.exit(0);
