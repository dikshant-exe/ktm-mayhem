// s68: raycast the ambulance windshield cream squares — identify mesh+material.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4472;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const out = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(true);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  let v = null, name = '';
  for (let i = 0; i < 40; i++) {
    v = window.__spawnKind('micro');
    name = v.mesh.userData.carName;
    if (name === 'ambulance') break;
  }
  if (name !== 'ambulance') return { err: 'no ambulance in rolls' };
  v.pos.set(0.8, 0, -30); v.heading = 0;
  v.mesh.position.set(0.8, 0, -30); v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);

  const THREE = g.THREE;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(2.4, 1.9, -25.2);
  cam.lookAt(0.8, 1.4, -29.2);
  cam.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  // sample a grid over the windshield area of the frame
  const hits = {};
  for (let sx = 0.2; sx <= 0.75; sx += 0.05) {
    for (let sy = 0.3; sy <= 0.75; sy += 0.05) {
      rc.setFromCamera(new THREE.Vector2(sx * 2 - 1, sy * 2 - 1), cam);
      const hs = rc.intersectObject(v.mesh, true);
      if (hs.length) {
        const h = hs[0];
        const mats = Array.isArray(h.object.material) ? h.object.material : [h.object.material];
        const key = (h.object.name || '(anon)') + ' | ' + mats.map(m => m && m.name).join(',') + ' | pt ' + h.point.x.toFixed(2) + ',' + h.point.y.toFixed(2) + ',' + h.point.z.toFixed(2);
        hits[key] = (hits[key] || 0) + 1;
      }
    }
  }
  return { hits };
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);
