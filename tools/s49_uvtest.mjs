// s49 uvtest: is the 2x in the texture transform or the mesh UVs?
// Drop two test quads next to the plaza box: A) same plazaTex, repeat 1,
// plane 3.6m -> bricks should be 0.45m if the transform is honest.
// B) plain white quad 1m for scale. Render paused top-down.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4319;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
await page.evaluate(() => {
  window.__setPaused(true);
  const g = window.__game;
  const T = g.THREE;
  // find the plaza brick mesh by raycast down at (-55,-55)
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
  const ray = new T.Raycaster();
  ray.set(new T.Vector3(-55, 50, -55), new T.Vector3(0, -1, 0));
  const h = ray.intersectObjects(list, false)[0];
  const srcTex = h.object.material.map;
  console.log('plaza tex repeat', srcTex.repeat.x, srcTex.repeat.y,
    'offset', srcTex.offset.x, srcTex.offset.y, 'rotation', srcTex.rotation,
    'wrap', srcTex.wrapS, 'size', srcTex.image.width);
  // A: 3.6m plane, repeat 1,1 — honest 1:1 tile
  const texA = srcTex.clone();
  texA.repeat.set(1, 1); texA.offset.set(0, 0); texA.rotation = 0; texA.needsUpdate = true;
  const quadA = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), new T.MeshBasicMaterial({ map: texA }));
  quadA.rotation.x = -Math.PI / 2;
  quadA.position.set(-52, 0.3, -58);
  g.scene.add(quadA);
  // B: white 1m scale quad
  const quadB = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xffffff }));
  quadB.rotation.x = -Math.PI / 2;
  quadB.position.set(-52, 0.32, -56.2);
  g.scene.add(quadB);
  // C: copy of the plaza box face: 3.6m plane with repeat 10/10
  const texC = srcTex.clone();
  texC.repeat.set(10, 10); texC.offset.set(0, 0); texC.rotation = 0; texC.needsUpdate = true;
  const quadC = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), new T.MeshBasicMaterial({ map: texC }));
  quadC.rotation.x = -Math.PI / 2;
  quadC.position.set(-52, 0.34, -53);
  g.scene.add(quadC);
  g.camera.position.set(-52, 12, -56);
  g.camera.lookAt(-52, 0, -56.001);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/s49_uvtest.png' });
console.log('shot uvtest');
await browser.close();
server.kill();
