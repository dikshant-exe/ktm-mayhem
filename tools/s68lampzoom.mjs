// s68: 1.2m macro of the cop's right headlamp + numeric unit placement dump.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4468;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const info = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(true);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  const v = window.__spawnKind('police');
  v.pos.set(0.8, 0, -30); v.heading = 0;
  v.mesh.position.set(0.8, 0, -30); v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);
  // find lamp units: groups whose child names match — name them? just count
  const lampUnits = [];
  v.mesh.traverse((o) => {
    if (o.isGroup && o.children.length === 2 && o.children[1].material?.name === 'qhead') {
      const wp = new (o.position.constructor)();
      o.getWorldPosition(wp);
      lampUnits.push({ local: [o.position.x.toFixed(2), o.position.y.toFixed(2), o.position.z.toFixed(2)], world: [wp.x.toFixed(2), wp.y.toFixed(2), wp.z.toFixed(2)] });
    }
  });
  return { lampUnits, carName: v.mesh.userData.carName };
});
console.log(JSON.stringify(info, null, 1));

await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(50, 16 / 9, 0.05, 4000);
  cam.position.set(1.9, 1.15, -27.6);
  cam.lookAt(1.35, 0.75, -28.35);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(80);
await page.screenshot({ path: 'shots/s68_lamp_macro.png', timeout: 20000 });
console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);
