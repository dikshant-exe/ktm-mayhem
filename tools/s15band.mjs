// s15b: identify the mustard band that crosses every elevated sweep frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
  cam.position.set(23, 9, 23);
  cam.lookAt(23, 16, 323);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
  const ray = new g.THREE.Raycaster();
  const res = [];
  for (const [px, py] of [[100, 270], [640, 270], [1100, 268], [640, 200]]) {
    const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(g.scene.children, true);
    res.push({
      px, py,
      hits: hits.slice(0, 3).map(h => ({
        type: h.object.type,
        name: h.object.name,
        matType: h.object.material?.type,
        color: h.object.material?.color ? '#' + h.object.material.color.getHexString() : null,
        mapSrc: h.object.material?.map?.image?.constructor?.name,
        blending: h.object.material?.blending,
        opacity: h.object.material?.opacity,
        point: h.point.toArray().map(v => +v.toFixed(1)),
        dist: +h.distance.toFixed(1),
        parentName: h.object.parent?.name,
      })),
    });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
