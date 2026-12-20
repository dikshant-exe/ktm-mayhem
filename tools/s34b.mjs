// s34b: follow-ups on the s34 evidence batch.
//   1. JACK at 2.5m (s34 stood 4.3m out — enter radius is 3.2, correctly
//      rejected). Capture the actual on-screen transition.
//   2. NIGHT LAMPS close-up: the chase-front shot showed dark cruiser
//      headlamps; measure the live emissive + shoot a crop.
//   3. MOON texture crop: maria read near-invisible at full-frame scale.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4251;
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
async function snap(name, from, to, fov = 62) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s34_${name}.png` });
  console.log('shot', name);
}

// ---------- 1. jack at 2.5m ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    const car = g.vehicles.vehicles.find(v => v.mode === 'parked' && v.kind === 'car' && !v.wrecked);
    car.pos.set(0, 0, 40);
    car.heading = 0;
    car.mesh.position.copy(car.pos);
    car.mesh.rotation.set(0, 0, 0);
    g.player.placeAt(new g.THREE.Vector3(1.8, 0, 41.4), Math.PI);
  });
  await freeze();
  await snap('jack2_before', [6.0, 2.2, 48], [1.2, 1.2, 41], 50);
  await thaw();
  await page.keyboard.press('e');
  await page.evaluate(() => { for (let i = 0; i < 4; i++) window.__stepOnce(1 / 30); });
  await freeze();
  const st = await page.evaluate(() => {
    const g = window.__game;
    return { driving: g.state.driving, vis: g.player.model.visible, kind: g.state.vehicle?.kind, hp: g.state.vehicle?.health };
  });
  console.log('after E', JSON.stringify(st));
  await snap('jack2_after', [6.0, 2.2, 48], [1.2, 1.2, 41], 50);
  await snap('jack2_after_close', [4.2, 1.9, 46], [0, 1.0, 40.5], 46);
  await thaw();
}

// ---------- 2. night lamps close-up ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.92; g.dayNight.loadshedding = false;
    const car = g.vehicles.vehicles.find(v => v.mode === 'parked' && v.kind === 'car' && !v.wrecked);
    car.pos.set(0, 0, 40); car.heading = 0.4;
    car.mesh.position.copy(car.pos); car.mesh.rotation.set(0, 0.4, 0);
    for (let i = 0; i < 6; i++) window.__stepOnce(1 / 30);
    const c = g.police.cruisers[0] || null;
    return null;
  });
  const probe = await page.evaluate(() => {
    const g = window.__game;
    const cars = g.vehicles.vehicles.filter(v => !v.wrecked && v.kind !== 'scooter');
    const c = cars.reduce((a, b) => Math.hypot(b.pos.x, b.pos.z - 40) < Math.hypot(a.pos.x, a.pos.z - 40) ? b : a);
    return {
      night: g.dayNight.nightFactor,
      cruiser: g.police.cruisers.map(v => ({ h: +v.headlight?.emissiveIntensity?.toFixed(2), t: +v.tailMat?.emissiveIntensity?.toFixed(2) })),
      sample: c ? { kind: c.kind, h: +c.headlight?.emissiveIntensity?.toFixed(2), t: +c.tailMat?.emissiveIntensity?.toFixed(2), x: +c.pos.x.toFixed(0), z: +c.pos.z.toFixed(0), headIsMat: !!c.headlight?.isMaterial } : null,
      pos: c ? [+c.pos.x.toFixed(1), +c.pos.z.toFixed(1), +c.heading.toFixed(2)] : null,
    };
  });
  console.log('lamp probe', JSON.stringify(probe));
  await freeze();
  const [x, z, h] = probe.pos;
  const fx = Math.sin(h), fz = Math.cos(h);
  await snap('lamp_night_close', [x + fx * 4 + 3, 1.6, z + fz * 4 + 3], [x, 0.9, z], 44);
  await thaw();
}

// ---------- 3. moon texture crop ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97; g.dayNight.loadshedding = false;
    for (let i = 0; i < 6; i++) window.__stepOnce(1 / 30);
  });
  const mp = await page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0)];
  });
  await freeze();
  const dist = Math.hypot(...mp);
  const s = 100 / dist;
  await snap('moon_crop', [mp[0] * s, mp[1] * s, mp[2] * s], mp, 30);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
