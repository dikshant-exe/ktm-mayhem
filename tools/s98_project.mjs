// s98c: project the frozen marquee tempo to screen space, dump its world
// bbox, and take a CLIPPED zoom screenshot around it — no more pose guessing.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.state = 'dry'; g.monsoon.timer = 1e9; g.monsoon.rain = 0;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 6.5, y: 0, z: -10 }, 0);
  g.dayNight.time = 20.5 / 24;
  window.__setPaused(false);
  window.__pumpHidden(40);
  g.player.setVisible(false);
  g.swarm._spawn();
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, -2 - i * 9));
  for (const v of g.swarm.convoy) { v.maxSpeed = 0; v.speed = 0; v._vmax = 0; }
  window.__setPaused(true);
  window.__pumpHidden(2);
  const lead = g.swarm.convoy[0];
  const p = lead.getPos(new g.THREE.Vector3());
  const box = new g.THREE.Box3().setFromObject(lead.mesh);
  const toScreen = (v3) => {
    const q = v3.clone().project(g.camera);
    return { x: Math.round((q.x * 0.5 + 0.5) * 1280), y: Math.round((-q.y * 0.5 + 0.5) * 720), z: +q.z.toFixed(3) };
  };
  window.__proj = {
    pos: { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) },
    camPos: { x: +g.camera.position.x.toFixed(2), y: +g.camera.position.y.toFixed(2), z: +g.camera.position.z.toFixed(2) },
    camTarget: g.camera.getWorldDirection(new g.THREE.Vector3()).toArray().map(n => +n.toFixed(2)),
    boxMin: box.min.toArray().map(n => +n.toFixed(2)),
    boxMax: box.max.toArray().map(n => +n.toFixed(2)),
    centerScreen: toScreen(box.getCenter(new g.THREE.Vector3())),
    minScreen: toScreen(box.min),
    maxScreen: toScreen(box.max),
    visible: lead.mesh.visible,
    inFrustum: undefined,
  };
  // frustum test on the mesh
  const frus = new g.THREE.Frustum();
  frus.setFromProjectionMatrix(new g.THREE.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
  window.__proj.inFrustum = frus.intersectsBox(box);
});
console.log(JSON.stringify(await page.evaluate(() => window.__proj)));
const proj = await page.evaluate(() => window.__proj);
const cx = Math.max(0, Math.min(1280, (proj.minScreen.x + proj.maxScreen.x) / 2));
const cy = Math.max(0, Math.min(720, (proj.minScreen.y + proj.maxScreen.y) / 2));
const w = Math.min(400, Math.abs(proj.maxScreen.x - proj.minScreen.x) + 80);
const h = Math.min(400, Math.abs(proj.maxScreen.y - proj.minScreen.y) + 80);
await page.screenshot({ path: 'shots/s98c_marquee_zoom_night.png', timeout: 45000, clip: { x: Math.max(0, cx - w / 2), y: Math.max(0, cy - h / 2), width: Math.min(1280, w), height: Math.min(720, h) } });
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
