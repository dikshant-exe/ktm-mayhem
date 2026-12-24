// s55b: aerial + ground shots of the outer street at (-184) to place the
// 9 parked cars / 11 peds the census found, and judge the edge district
// buildings as themselves (day_edge_street read as flat pastel cardboard).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4347;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { if (window.__raf) window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s55b_${name}.png` });
  console.log('shot', name);
}
await page.evaluate(() => { window.__game.dayNight.time = 0.5; });
await step(6, 0.05);
await freeze();

// mark where the parked cars actually are (debug boxes)
await page.evaluate(() => {
  const g = window.__game;
  const T = new THREE.BoxGeometry(1, 1, 1), M = new THREE.MeshBasicMaterial({ color: 0xff00ff });
  window.__marks = [];
  for (const v of g.vehicles.vehicles) {
    if (v.mode !== 'parked') continue;
    if (Math.hypot(v.pos.x + 184, v.pos.z) > 90) continue;
    const m = new THREE.Mesh(T, M);
    m.position.set(v.pos.x, 2.5, v.pos.z); m.scale.set(1.2, 5, 1.2);
    g.scene.add(m); window.__marks.push(m);
  }
  // ped marks too
  const M2 = new THREE.MeshBasicMaterial({ color: 0x00ffcc });
  for (const p of g.peds.peds) {
    if (!p.model.visible) continue;
    if (Math.hypot(p.pos.x + 184, p.pos.z) > 90) continue;
    const m = new THREE.Mesh(T, M2);
    m.position.set(p.pos.x, 2.5, p.pos.z); m.scale.set(0.8, 5, 0.8);
    g.scene.add(m); window.__marks.push(m);
  }
  return window.__marks.length;
});
await snap('aerial_marks', [-184, 150, 0], [-184, 0, 0], 60);
const nmarks = await page.evaluate(() => window.__marks.length);
console.log('marks', nmarks);

// remove marks, ground-level shots
const removeMarks = () => page.evaluate(() => {
  const g = window.__game;
  for (const m of window.__marks) { m.parent && m.parent.remove(m); }
});
await removeMarks();
await snap('ground_south', [-184, 1.8, 60], [-184, 1.2, 10], 60);
await snap('ground_north', [-184, 1.8, -70], [-184, 1.2, -20], 60);
await snap('edge_junction', [-160, 2.2, 24], [-190, 1.2, 0], 60);
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);
