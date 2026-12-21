// s36 husk verify: wrecks after the fireball dies (fire masked the s36b read)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4279;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s36c_${name}.png` });
  console.log('shot', name);
}
await load('?time=0.5');
{
  const st = await page.evaluate(() => {
    const g = window.__game;
    const picks = [];
    for (const kind of ['car', 'van']) {
      const v = g.vehicles.vehicles.find(v => !v.wrecked && v.kind === kind && !picks.includes(v));
      if (v) picks.push(v);
    }
    picks.forEach((v, i) => {
      v.pos.set(-8 + i * 16, 0, 20); v.mesh.position.copy(v.pos);
      v.mesh.rotation.set(0, 0.4, 0); v.mode = 'parked';
      v.takeDamage(1000);
    });
    return picks.map(v => ({ kind: v.kind, wrecked: v.wrecked }));
  });
  console.log(JSON.stringify(st));
  // let the fireball die (fire ~2.5s, smolder smoke keeps leaking — fine)
  await page.waitForTimeout(6500);
  await freeze();
  await snap('car_husk', [-3.5, 2.0, 24.5], [-8, 1.0, 20], 42);
  await snap('van_husk', [12.5, 2.2, 25], [8, 1.0, 20], 42);
  await snap('husk_wide', [0, 3.2, 34], [-1, 1.0, 20], 50);
  await thaw();
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
