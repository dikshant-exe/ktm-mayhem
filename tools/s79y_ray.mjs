import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4477;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(-150, 1.7, -180);
  cam.lookAt(-400, 2.2, -600);
  const rc = new THREE.Raycaster();
  // object was at screen ~ (560, 530) in 1280x720
  rc.setFromCamera(new THREE.Vector2(560 / 1280 * 2 - 1, -(530 / 720 * 2 - 1)), cam);
  const hits = rc.intersectObjects(g.scene.children, true);
  return hits.slice(0, 6).map(h => ({
    name: h.object.name || h.object.type,
    inst: h.object.isInstancedMesh ? h.instanceId : -1,
    d: +h.distance.toFixed(1),
    p: [h.point.x.toFixed(1), h.point.y.toFixed(2), h.point.z.toFixed(1)],
    mat: h.object.material && h.object.material.color ? h.object.material.color.getHexString() : '?',
  }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
