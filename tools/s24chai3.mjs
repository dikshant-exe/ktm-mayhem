// chai +X side shot with engulf guard: raycast first, accept clear poses only
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4231', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4231/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(900);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const res = await page.evaluate(() => {
  const g = window.__game;
  const p = g.chaiStop.pos;
  const cand = [[-4.5, -1.5, 1.7], [-5.5, -2.5, 1.7], [-3.8, -3.5, 1.7], [-6.5, -4, 2.0], [-5, -6, 1.7], [-7.5, -2, 1.7], [-4.2, -0.5, 1.7]];
  g.scene.updateMatrixWorld(true);
  const ray = new g.THREE.Raycaster();
  const ok = [];
  for (const [ox, oz, y] of cand) {
    const from = new g.THREE.Vector3(p.x + ox, y, p.z + oz);
    const dir = new g.THREE.Vector3(p.x, 1.2, p.z).sub(from).normalize();
    ray.set(from, dir); ray.far = 100;
    let hits = [];
    try { hits = ray.intersectObjects(g.scene.children, true); } catch (e) { }
    // clear if the first hit is the stall group itself (chaiStop group is g.chaiStop.group)
    const first = hits.find(h => h.distance > 0.5);
    const inStall = first && g.chaiStop.group.getObjectById(first.object.id) !== undefined;
    ok.push({ ox, oz, y, d: first ? +first.distance.toFixed(1) : null, inStall });
  }
  return { p: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }, ok };
});
console.log(JSON.stringify(res, null, 1));
const good = res.ok.filter(o => o.inStall);
const pick = good[0] || res.ok.filter(o => o.d === null || o.d > 4)[0];
if (!pick) { console.log('no clear pose'); process.exit(1); }
await page.evaluate(([p, o]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(p.x + o.ox, o.y, p.z + o.oz);
  cam.lookAt(p.x, 1.2, p.z);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
}, [res.p, pick]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s24c3_side.png' });
console.log('shot with', JSON.stringify(pick));
await browser.close(); server.kill(); process.exit(0);
