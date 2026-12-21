// s37 fresh-eyes batch. Targets:
//   A. POLICE CRUISER close-ups — the paint, lightbar and siren flap have
//      never been judged as finished shots (s30 judged lamps on civcars).
//   B. CHASE IN ACTION — cruisers pursuing the player, judged as a frame.
//   C. ANIMAL close-ups — cow (idle/eating) and street dog, never judged
//      as finished close shots (only "present in street frames").
//   D. NIGHT MOONRISE carry-forward (s33) from an open vantage.
//   E. REGRESSION: street day, player scooter three-quarter.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4272;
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
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__stepOnce(1 / 30); }, n);

// moonDisc rides the GAME camera; when we render from a custom vantage we
// re-seat it relative to that vantage using the same formula as main.js.
async function snap(name, from, to, fov = 55, moon = false) {
  await page.evaluate(([from, to, fov, moon]) => {
    const g = window.__game;
    if (moon) {
      const t = new g.THREE.Vector3(g.dayNight.sunOffset.x, g.dayNight.sunHeight * 70 + 8, 24).normalize();
      g.sky.moonDisc.position.set(...from).addScaledVector(t, -395);
    }
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov, moon]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s37_${name}.png` });
  console.log('shot', name);
}

// ---------- A+B. police cruiser + chase ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    g.player.placeAt(new g.THREE.Vector3(0, 0, 8), 0);
    g.police.addCrime(1.4);
    for (let i = 0; i < 120; i++) window.__stepOnce(1 / 30); // 4s of pursuit
    const c = g.police.cruisers[0];
    if (!c) return { cruisers: 0 };
    return { cruisers: g.police.cruisers.length, stars: g.police.stars, cpos: c.pos.toArray().map(v => +v.toFixed(1)), dist: +c.pos.distanceTo(g.player.pos).toFixed(1) };
  });
  console.log('police:', JSON.stringify(info));
  await freeze();
  const cp = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers[0];
    if (!c) return null;
    // park the cruiser on the street for a static beauty shot
    c.pos.set(0, 0, 20); c.mesh.position.copy(c.pos);
    c.heading = Math.PI; c.mesh.rotation.y = Math.PI;
    c.speed = 0; c.mode = 'parked';
    if (c.lightbar) { c.lightbar[0].material.emissiveIntensity = 0.1; c.lightbar[1].material.emissiveIntensity = 1.6; }
    return 1;
  });
  if (cp) {
    await snap('police_front', [1.8, 1.2, 25.5], [0, 0.9, 20], 40);
    await snap('police_quarter', [5.5, 2.2, 26], [0, 1.0, 20], 42);
  }
  // chase in action: thaw, let them close in, freeze mid-pursuit
  await thaw();
  await step(60);
  await freeze();
  const chase = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers[0];
    if (!c) return null;
    const p = g.player.pos;
    const dir = new g.THREE.Vector3().subVectors(c.pos, p).normalize();
    const side = new g.THREE.Vector3(-dir.z, 0, dir.x);
    const from = p.clone().addScaledVector(dir, 14).addScaledVector(side, 4); from.y = 3.2;
    return { from: from.toArray().map(v => +v.toFixed(1)), to: [c.pos.x, 1.1, c.pos.z], dist: +c.pos.distanceTo(p).toFixed(1) };
  });
  console.log('chase cam:', JSON.stringify(chase));
  if (chase) await snap('chase_action', chase.from, chase.to, 55);
  await thaw();
}

// ---------- police at night ----------
await load('?time=0.5');
{
  const ok = await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.97;
    g.dayNight.loadshedding = false;
    g.player.placeAt(new g.THREE.Vector3(0, 0, 8), 0);
    g.police.addCrime(1.4);
    for (let i = 0; i < 120; i++) window.__stepOnce(1 / 30);
    const c = g.police.cruisers[0];
    if (!c) return false;
    c.pos.set(0, 0, 20); c.mesh.position.copy(c.pos);
    c.heading = Math.PI; c.mesh.rotation.y = Math.PI;
    c.speed = 0; c.mode = 'parked';
    return true;
  });
  if (ok) {
    await freeze();
    await snap('police_night', [2.4, 1.6, 26], [0, 1.0, 20], 45);
    await thaw();
  }
}

// ---------- C. animals ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    const cow = g.cows.cows[0];
    cow.pos.set(0, 0, 30); cow.heading = 0.4;
    cow.idleTimer = 99; cow.startleTimer = 0; cow.speed = 0;
    cow.rig.play('Idle', { fade: 0 }); cow.rig.update(0.05);
    cow.mesh.position.copy(cow.pos); cow.mesh.rotation.y = cow.heading;
    const cow2 = g.cows.cows[1];
    cow2.pos.set(7, 0, 30); cow2.heading = -0.3;
    cow2.idleTimer = 99; cow2.startleTimer = 0; cow2.speed = 0;
    cow2.rig.play('Eating', { fade: 0 }); cow2.rig.update(0.3);
    cow2.mesh.position.copy(cow2.pos); cow2.mesh.rotation.y = cow2.heading;
    const dog = g.peds.dogs[0];
    dog.pos.set(4, 0, 25); dog.heading = 2.6;
    dog.idleTimer = 99; dog.fleeTimer = 0; dog.speed = 0;
    dog.rig.play('Idle', { fade: 0 }); dog.rig.update(0.05);
    dog.model.position.copy(dog.pos); dog.model.rotation.y = dog.heading;
  });
  await freeze();
  await snap('cow_idle', [3.2, 1.8, 33.5], [0, 1.3, 30], 40);
  await snap('cow_eat', [9.2, 1.4, 33], [7, 0.9, 30], 40);
  await snap('dog', [5.2, 0.9, 27.2], [4, 0.5, 25], 38);
  await snap('cow_dog_street', [6, 2.0, 38], [3, 1.0, 27], 50);
  await thaw();
}

// ---------- D. night moonrise from open vantage ----------
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.88;
    g.dayNight.loadshedding = false;
    for (let i = 0; i < 30; i++) window.__stepOnce(1 / 30);
    return { sunH: +g.dayNight.sunHeight.toFixed(3), nf: +g.dayNight.nightFactor.toFixed(2), off: g.dayNight.sunOffset.toArray().map(v => +v.toFixed(2)) };
  });
  console.log('night state:', JSON.stringify(info));
  await freeze();
  // open vantage: above the rooftop line at the town edge, looking out
  await snap('moonrise', [80, 26, -150], [20, 30, -420], 60, true);
  await snap('moon_high', [0, 30, -160], [0, 55, -420], 60, true);
  await thaw();
}

// ---------- E. regression ----------
await load('?time=0.5');
{
  await freeze();
  await snap('street_day', [2, 1.9, -60], [0, 2.2, 120], 62);
  await thaw();
  await page.evaluate(() => {
    const g = window.__game;
    g.player.placeAt(new g.THREE.Vector3(4, 0, 24), 2.4);
    for (let i = 0; i < 10; i++) window.__stepOnce(1 / 30);
  });
  await freeze();
  await snap('scooter_quarter', [8.5, 1.9, 27.5], [4, 1.1, 24], 42);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
