// s34h: sample the live skin texture AT the cells the body uses, and render
// the car with an unlit basic material to remove lighting confounds.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4258;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const out = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  const tex = v.mesh.userData.paint.map;
  const cv = tex.image;
  const ctx = cv.getContext('2d');
  const px = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3);
  const cells = ['7,10', '7,2', '5,10', '8,15', '7,1', '9,6'];
  const sampled = {};
  for (const k of cells) {
    const [cx, cy] = k.split(',').map(Number);
    sampled[k] = px(Math.floor(cx * cv.width / 16 + cv.width / 32), Math.floor(cy * cv.height / 16 + cv.height / 32));
  }
  // also with flipY interpretation: canvas row = 15 - cy
  const flipped = {};
  for (const k of cells) {
    const [cx, cy] = k.split(',').map(Number);
    flipped[k] = px(Math.floor(cx * cv.width / 16 + cv.width / 32), Math.floor((15 - cy) * cv.height / 16 + cv.height / 32));
  }
  return { name: v.mesh.userData.carName, paintHex: v.mesh.userData.paint.color.getHexString(), sampled, flipped, texFlipY: tex.flipY, colorSpace: tex.colorSpace };
});
console.log(JSON.stringify(out, null, 1));
// unlit render of the same car
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  const m = new g.THREE.MeshBasicMaterial({ map: v.mesh.userData.paint.map });
  v.mesh.traverse(o => { if (o.isMesh && !o.name.startsWith('wheel')) o.material = m; });
});
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  const cam = new (g.camera.constructor)(40, 16 / 9, 0.3, 4000);
  cam.position.set(v.pos.x + 7, 2.0, v.pos.z);
  cam.lookAt(v.pos.x, 0.7, v.pos.z);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s34_unlit.png' });
console.log('shot s34_unlit');
await browser.close();
server.kill();
process.exit(0);
