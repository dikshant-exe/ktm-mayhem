// s30 verify: lens-textured body lamps, rebuilt street lamp, tempo side close-up.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4233', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
async function load(q) {
  await page.goto(`http://localhost:4233/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s30_${name}.png`, timeout: 90000 });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---- A. parked vehicle rear close-up (lens pads) ----
await load('?time=0.5');
{
  const car = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind !== 'scooter');
    return list.slice(0, 8).map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2), kind: v.kind }));
  });
  console.log('parked', JSON.stringify(car));
  await freeze();
  for (let i = 0; i < Math.min(3, car.length); i++) {
    const c = car[i];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await snap(`lens_rear_${i}_${c.kind}`, [c.x - fx * 3.6 + 1.1, 1.3, c.z - fz * 3.6 + 0.7], [c.x, 0.9, c.z]);
    await snap(`lens_front_${i}_${c.kind}`, [c.x + fx * 3.4 + 1.0, 1.3, c.z + fz * 3.4 + 0.6], [c.x, 0.9, c.z]);
  }
  await thaw();
}

// ---- B. street lamp close-up + night ----
{
  const lx = 46 + 5.3, lz = 46 + 5.3;
  await freeze();
  await snap('lamp2_day', [lx + 4.2, 1.9, lz + 3.6], [lx - 0.3, 4.6, lz]);
  await snap('lamp2_day_tight', [lx + 2.2, 4.6, lz + 1.8], [lx - 0.5, 5.1, lz]);
  await thaw();
}
await load('?time=0.97');
{
  const lx = 46 + 5.3, lz = 46 + 5.3;
  await freeze();
  await snap('lamp2_night', [lx + 5.5, 2.1, lz + 4.5], [lx - 0.4, 4.2, lz]);
  await thaw();
}

// ---- C. tempo side close-up (judge side windows before touching) ----
await load('?time=0.5');
{
  const cars = await page.evaluate(() => {
    const g = window.__game;
    const list = (g.vehicles.vehicles || []).filter(v => v && !v.wrecked && v.kind === 'tempo');
    return list.map(v => ({ x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), h: +v.heading.toFixed(2) }));
  });
  console.log('tempos', JSON.stringify(cars));
  if (cars.length) {
    await freeze();
    const c = cars[0];
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    await snap('tempo_side', [c.x - fz * 5.5, 1.5, c.z + fx * 5.5], [c.x, 1.0, c.z]);
    await snap('tempo_34', [c.x - fx * 5 + -fz * 4, 1.5, c.z - fz * 5 + fx * 4], [c.x, 1.0, c.z]);
    await thaw();
  }
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
