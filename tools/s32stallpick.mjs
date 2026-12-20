// s32: overhead layout shot of the stall row at (-6.6,8) to pick a
// deterministic close vantage (clearSnap keeps landing inside trees/vendors).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4251', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:4251/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.evaluate(([from, to]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(...from);
  cam.lookAt(...to);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
}, [[-6.6, 26, 30], [-6.6, 0, 8]]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s32v_layout.png' });
// stall orientations near the plaza
const info = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  for (const gr of g.market.groups) {
    const p = new g.THREE.Vector3(); gr.getWorldPosition(p);
    if (Math.hypot(p.x + 6.6, p.z - 8) < 20) out.push([+p.x.toFixed(1), +p.z.toFixed(1), +gr.rotation.y.toFixed(2)]);
  }
  return out;
});
console.log('stalls near:', JSON.stringify(info));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
