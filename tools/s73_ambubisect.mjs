// s73: bisect the cream squares on the ambulance windshield — render the
// template alone, hiding one candidate at a time.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4498;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000, polling: 1000 });
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(500);
// stub the renderer during warm pumps, then unstub (s69 pattern)
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});

const variants = [
  ['all', []],
  ['noWhite', ['Ambulance_1']],
  ['noWindows', ['Ambulance_3']],
  ['noGrey', ['Ambulance_4']],
  ['noDriver', []],
];
for (const [name, hide] of variants) {
  await page.evaluate(([name, hide]) => {
    const g = window.__game;
    // fresh clone each time
    if (window.__ambuTest) { g.scene.remove(window.__ambuTest); }
    const built = g.assets.cloneAmbulance();
    const s = built.scene;
    window.__ambuTest = s;
    s.traverse((o) => { if (o.isMesh && hide.includes(o.name)) o.visible = false; });
    if (name === 'noDriver') {
      s.traverse((o) => { if (o.isSkinnedMesh || (o.userData && o.userData.driver)) o.visible = false; });
    }
    g.scene.add(s);
    s.updateMatrixWorld(true);
    // find glass box for framing
    const box = new g.THREE.Box3().setFromObject(s);
    const c = box.getCenter(new g.THREE.Vector3());
    const cam = g.camera;
    cam.position.set(c.x + 2.2, c.y + 1.0, c.z + 5.2);
    cam.lookAt(c.x, c.y + 0.2, c.z);
    cam.fov = 40;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [name, hide]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s73_ambu_bisect_${name}.png`, timeout: 60000 });
  console.log('shot', name);
}
await browser.close(); server.kill(); process.exit(0);
