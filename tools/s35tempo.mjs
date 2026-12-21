// s35f: tempo four-quarter lineup at fixed vantages
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4276;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const ok = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'tempo' && !v.wrecked);
  if (!v) return false;
  v.pos.set(0, 0, 0); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, 0, 0); v.mode = 'parked';
  return true;
});
console.log('tempo', ok);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to, fov = 40) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s35f_${name}.png` });
  console.log('shot', name);
}
await snap('front', [0, 1.6, 6.5], [0, 1.0, 0]);
await snap('frontq', [4.2, 1.7, 4.5], [0, 1.0, 0]);
await snap('side', [6.5, 1.6, 0], [0, 1.0, 0]);
await snap('rearq', [-4.2, 1.8, -4.5], [0, 1.0, 0]);
await browser.close(); server.kill(); process.exit(0);
