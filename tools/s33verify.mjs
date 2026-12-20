// s33 verify: moon orbit fix, damage soot, dusk pole retake.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4247;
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
  await page.screenshot({ path: `shots/s33v_${name}.png` });
  console.log('shot', name);
}
async function setNight(t) {
  await page.evaluate(tt => {
    const g = window.__game;
    g.dayNight.time = tt;
    g.dayNight.loadshedding = false;
  }, t);
  // the sky/moon placement lives in the sim loop; step it deterministically
  // (headless rAF may stall — the s32 trap)
  await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__stepOnce(1 / 30); });
}

// ---------- A. moon ----------
await load('?time=0.5');
{
  const m1 = await page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0)];
  });
  console.log('moon world pos at night:', JSON.stringify(m1));
  await setNight(0.97);
  const m = await page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0), +g.sky.moonDisc.material.opacity.toFixed(2)];
  });
  console.log('moon after fix:', JSON.stringify(m));
  const [mx, my, mz] = m;
  const dist = Math.hypot(mx, my, mz);
  const cam = [mx * (dist - 380) / dist + 0, Math.max(my * (dist - 380) / dist, 3), mz * (dist - 380) / dist];
  await freeze();
  await snap('moon_sky', cam, [mx, my, mz], 55);
  await snap('moon_close', cam.map((v, i) => (i === 1 ? Math.max(v, 4) : v)), [mx, my, mz], 28);
  // dusk moon just above the horizon
  await thaw();
  await setNight(0.73);
  const md = await page.evaluate(() => {
    const g = window.__game;
    const p = new g.THREE.Vector3();
    g.sky.moonDisc.getWorldPosition(p);
    return [+p.x.toFixed(0), +p.y.toFixed(0), +p.z.toFixed(0)];
  });
  await freeze();
  await snap('moon_dusk', [md[0] * 0.3, 2.0, md[2] * 0.3], [md[0], Math.max(md[1], 6), md[2]], 50);
  await thaw();
}

// ---------- B. damage soot: graded pair on the open road ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    const vs = g.vehicles.vehicles.filter(v => !v.wrecked && v.mode !== 'parked');
    const a = vs.find(v => v.kind === 'car') || vs[0];
    const b = vs.find(v => v.kind === 'micro') || vs[1];
    const c = vs.find(v => v.kind === 'car' && v !== a) || vs[2];
    if (!a || !b || !c) return null;
    // x=0 is the empty straight road (s31 deterministic vantage); stay on it
    a.pos.set(0, 0, 58); a.mesh.position.copy(a.pos); a.mesh.rotation.set(0, 0.25, 0); a.mode = 'parked';
    b.pos.set(0, 0, 68); b.mesh.position.copy(b.pos); b.mesh.rotation.set(0, -0.2, 0); b.mode = 'parked';
    c.pos.set(0, 0, 48); c.mesh.position.copy(c.pos); c.mesh.rotation.set(0, 0.1, 0); c.mode = 'parked'; // FRESH control
    a.takeDamage(70); a.health = 30; a.applyDamageLook(); // heavy
    b.takeDamage(25); b.health = 75; b.applyDamageLook(); // light
    // seed fresh smoke over the heavy one, then advance just a little so
    // puffs are still young and visible in the still
    const p = new g.THREE.Vector3();
    for (let i = 0; i < 10; i++) {
      p.set(a.pos.x + (Math.random() - 0.5), 0.9, a.pos.z + (Math.random() - 0.5));
      g.smoke.emit(p, null);
    }
    for (let i = 0; i < 3; i++) g.smoke.update(1 / 30);
    return { a: [a.pos.x, a.pos.z], b: [b.pos.x, b.pos.z] };
  });
  console.log('beaten', JSON.stringify(info));
  if (info) {
    await freeze();
    // camera on the road looking back along it: fresh control nearest, heavy beyond
    await snap('damage_ab', [2.4, 1.9, 70], [0, 1.1, 44], 55);
    await snap('damage_heavy_close', [2.8, 1.7, 64], [0, 1.0, 58], 50);
    await snap('damage_light_close', [2.8, 1.7, 74], [0, 1.0, 68], 50);
    await thaw();
  }
}

// ---------- C. dusk pole retake (s33 evidence hit the frame-wait trap) ----------
await load('?time=0.5');
{
  await setNight(0.88);
  await freeze();
  const px = -46 + 5.5, pz = -46 + 23;
  await snap('pole_dusk', [px + 7, 1.7, pz - 9], [px, 5.5, pz], 55);
  await snap('wires_dusk_along', [px + 2, 1.7, pz - 14], [px, 5.6, pz + 16], 55);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
