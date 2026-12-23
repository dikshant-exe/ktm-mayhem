// s49 uvtest2: (A) 36m plane + plazaTex repeat10 — does a PLANE at the same
// size repeat honestly? (B) repaint the plaza box's map with magenta/white
// stripes — if the visible surface stays brick, the visible mesh is NOT the
// probed box.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4321;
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
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld) list.push(o); });
  const ray = new T.Raycaster();
  ray.set(new T.Vector3(-55, 50, -55), new T.Vector3(0, -1, 0));
  const hits = ray.intersectObjects(list, false);
  const boxMesh = hits[0].object;
  const srcTex = boxMesh.material.map;
  window.__plazaHits = hits.length;
  // B: stripes on the box
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 64;
  const sx = sc.getContext('2d');
  for (let i = 0; i < 8; i++) { sx.fillStyle = i % 2 ? '#ff00ff' : '#ffffff'; sx.fillRect(i * 8, 0, 8, 64); }
  const stripeTex = new T.CanvasTexture(sc);
  stripeTex.wrapS = stripeTex.wrapT = T.RepeatWrapping;
  stripeTex.repeat.set(10, 10);
  boxMesh.material = new T.MeshBasicMaterial({ map: stripeTex });
  // A: 36m plane with plazaTex repeat 10 beside the box
  const quadD = new T.Mesh(new T.PlaneGeometry(36, 36), new T.MeshBasicMaterial({ map: srcTex }));
  quadD.rotation.x = -Math.PI / 2;
  quadD.position.set(-52, 1.0, -69);  // overlaps plaza, floats 1m above
  g.scene.add(quadD);
  g.camera.position.set(-55, 40, -61);
  g.camera.lookAt(-55, 0, -61.001);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/s49_uvtest2.png', timeout: 60000 });
console.log('shot uvtest2');
await browser.close();
server.kill();
