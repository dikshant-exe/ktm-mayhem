// s35e: night street (proper sim-stepped night per s33 harness note) +
// wheel/tempo close-ups for harsh judging.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4275;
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
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s35e_${name}.png` });
  console.log('shot', name);
}
async function night(t) {
  await page.evaluate(tt => {
    const g = window.__game;
    g.dayNight.time = tt;
    g.dayNight.loadshedding = false;
    if (typeof window.__stepOnce === 'function') window.__stepOnce(10);
  }, t);
  await page.waitForTimeout(400);
}

// night street canyon
await load('?time=0.5');
await night(0.97);
await freeze();
await snap('night_canyon', [2, 1.9, -60], [0, 2.2, 120], 62);
await snap('night_close', [4, 1.8, 8], [0, 1.2, 30], 55);
await thaw();

// wheel + tempo close-up (day)
await load('?time=0.5');
{
  const picks = await page.evaluate(() => {
    const g = window.__game;
    const vs = g.vehicles.vehicles.filter(v => v.kind !== 'scooter' && !v.wrecked);
    const tempo = vs.find(v => v.kind === 'tempo');
    const car = vs.find(v => v.kind === 'car');
    const out = [];
    if (tempo) { tempo.pos.set(-6, 0, 0); tempo.mesh.position.copy(tempo.pos); tempo.mesh.rotation.set(0, 0.5, 0); tempo.mode = 'parked'; out.push(tempo); }
    if (car) { car.pos.set(6, 0, 0); car.mesh.position.copy(car.pos); car.mesh.rotation.set(0, -0.5, 0); car.mode = 'parked'; out.push(car); }
    return out.map(v => ({ k: v.kind }));
  });
  console.log('picks', JSON.stringify(picks));
  await freeze();
  await snap('wheel_close', [6 + 3.2, 0.9, 2.2], [6, 0.45, 0], 40);
  await snap('tempo_close', [-6 + 4.5, 1.8, 5], [-6, 1.1, 0], 45);
  await thaw();
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
