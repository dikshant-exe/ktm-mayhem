// s16: raycast the red/green dome squares in the s16dome_34 pose (g.THREE exposed).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new g.THREE.PerspectiveCamera(55, 16 / 9, 0.5, 4000);
  cam.position.set(30, 1.8, 34);
  cam.lookAt(23, 3.5, 23);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
  const ray = new g.THREE.Raycaster();
  const res = [];
  for (const [px, py] of [[735, 235], [755, 315], [700, 230], [620, 340]]) {
    const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(g.scene.children, true);
    res.push({
      px, py,
      top: hits.slice(0, 3).map(h => ({
        geom: h.object.geometry?.type,
        mapped: h.object.material?.map ? (h.object.material.map.image?.width + 'x' + h.object.material.map.image?.height) : null,
        hex: h.object.material?.color ? '#' + h.object.material.color.getHexString() : null,
        blending: h.object.material?.blending,
        uv: h.uv ? [+h.uv.x.toFixed(2), +h.uv.y.toFixed(2)] : null,
        point: h.point.toArray().map(v => +v.toFixed(1)),
      })),
    });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
