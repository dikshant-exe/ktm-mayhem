// s54 night-lift verify: dog + cow at night, corridor-safe, before/after
// treatment not available — so A/B against day + against the old shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4344;
mkdirSync('shots', { recursive: true });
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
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
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s54n_${name}.png` });
  console.log('shot', name);
}
async function clearVehicles(x, z, r = 30) {
  await page.evaluate(([x, z, r]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (Math.hypot(v.pos.x - x, v.pos.z - z) < r) {
        if (v.mode === 'parked') { v.pos.x += 140; v.mesh.position.copy(v.pos); }
        else { v.pos.x -= 140; v.mesh.position.copy(v.pos); }
      }
    }
  }, [x, z, r]);
}

// night dog + cow on a lit street
await load('?time=0.93');
{
  const p = await page.evaluate(() => {
    const g = window.__game;
    const d = g.peds.dogs[0], c = g.cows.cows[0];
    d.pos.set(-2.5, 0, -46); d.heading = Math.PI; d.idleTimer = 3; d.fleeTimer = 0;
    c.pos.set(3.0, 0, -60); c.heading = -Math.PI / 2 + 0.4; c.idleTimer = 4; c.startleTimer = 0;
    c._idleClip = 'Idle'; c.rig.play('Idle');
    for (let i = 0; i < 10; i++) window.__stepOnce(0.05);
    return { nf: g.dayNight.nightFactor, d: d.pos.toArray(), c: c.pos.toArray() };
  });
  console.log('nightFactor', p.nf);
  await clearVehicles(0, -55, 40);
  await freeze();
  await snap('dog_night', [p.d[0] + 1.9, 1.0, p.d[2] + 2.6], [p.d[0], 0.55, p.d[2]], 46);
  await snap('cow_night', [p.c[0] + 2.2, 1.9, p.c[2] + 4.2], [p.c[0], 1.2, p.c[2]], 52);
  await thaw();
}

// day dog + cow (no regression — emissive 0.03 in daylight should be invisible)
await load('?time=0.5');
{
  const p = await page.evaluate(() => {
    const g = window.__game;
    const d = g.peds.dogs[0], c = g.cows.cows[0];
    d.pos.set(-2.5, 0, -46); d.heading = Math.PI / 2; d.idleTimer = 3; d.fleeTimer = 0;
    c.pos.set(3.0, 0, -60); c.heading = -Math.PI / 2 + 0.4; c.idleTimer = 4; c.startleTimer = 0;
    c._idleClip = 'Idle'; c.rig.play('Idle');
    for (let i = 0; i < 10; i++) window.__stepOnce(0.05);
    return { d: d.pos.toArray(), c: c.pos.toArray() };
  });
  await clearVehicles(0, -55, 40);
  await freeze();
  await snap('dog_day', [p.d[0] + 1.9, 1.0, p.d[2] + 2.6], [p.d[0], 0.55, p.d[2]], 46);
  await snap('cow_day', [p.c[0] + 2.2, 1.9, p.c[2] + 4.2], [p.c[0], 1.2, p.c[2]], 52);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
