// s40 evidence batch — GAME STATES never visually judged (s13 could not
// trigger them; only probe-level verification ever happened):
//   A. BUSTED — on foot, cornered by a cruiser, the arrest moment itself
//   B. RESPRAY — drive into the paint bay, the before/after
//   C. REPAIR — a sooted hp-15 wreck rolling into Bhim Auto Works
//   D. GARAGE — Lakpa's delivered ride popping into the world
//   E. TRAFFIC LIGHTS in action — NS green vs EW green at night + day
// All states driven deterministically via __stepOnce (headless rAF lesson).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4311;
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
  await page.screenshot({ path: `shots/s40_${name}.png` });
  console.log('shot', name);
}
// Park every ambient vehicle far away so composition shots stay clean.
const clearStreets = () => page.evaluate(() => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) {
    if (v === g.state.vehicle) continue;
    if (v.kind === 'police') continue;
    v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos);
  }
  return g.vehicles.vehicles.length;
});

// ---------- A. BUSTED ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => {
    const g = window.__game;
    // player on foot mid-road, facing north
    g.player.placeAt({ x: 0, y: 0, z: 30 }, Math.PI); // facing -Z (south, toward camera)
    g.police.wanted = 2.2; g.police.lastCrime = 0;
    // a cruiser right in front of the player, stopped
    const v = new (g.vehicles.vehicles[0].constructor)('police', 'police');
    v.pos.set(0.6, 0, 33.6);
    v.heading = Math.atan2(0 - 0.6, 30 - 33.6); // face the player
    v.speed = 0; v.vel.set(0, 0, 0);
    v.mesh.position.copy(v.pos); v.mesh.rotation.y = v.heading;
    g.vehicles.add(v);
    g.police.cruisers.push(v);
    return { cruisers: g.police.cruisers.length };
  });
  // cornered frame: a few steps so the lightbar flaps, then freeze mid-count
  await step(8);
  await freeze();
  const mid = await page.evaluate(() => ({
    bustedTimer: window.__game.police.bustedTimer,
    d: window.__game.police.cruisers[0] ? window.__game.police.cruisers[0].pos.distanceTo(window.__game.player.pos) : null,
    toast: document.querySelector('#toast')?.textContent,
  }));
  console.log('mid-cornered', JSON.stringify(mid));
  await snap('busted_cornered', [0, 1.65, 24], [0, 1.2, 32.5], 58);
  await snap('busted_cornered_hi', [4.5, 7.5, 22], [0, 1.0, 31.5], 55);
  await thaw();
  // push through the 1.6s cornered timer -> bust fires
  const bust = await page.evaluate(() => {
    const g = window.__game;
    let frames = 0;
    while (g.police.cruisers.length > 0 && frames < 200) { window.__stepOnce(1 / 30); frames++; }
    return {
      frames,
      cruisers: g.police.cruisers.length,
      toast: document.querySelector('#toast')?.textContent,
      wanted: g.police.stars,
    };
  });
  console.log('bust', JSON.stringify(bust));
  await freeze();
  await snap('busted_after', [0, 1.65, 24], [0, 1.2, 32.5], 58);
  await thaw();
}

// ---------- B. RESPRAY ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => window.__giveCar());
  const bay = await page.evaluate(() => {
    const g = window.__game;
    const s = g.shops.shops[0]; // paint
    const v = g.state.vehicle;
    v.pos.set(s.world.x, 0, s.world.z);
    v.heading = 0; v.speed = 0; v.vel.set(0, 0, 0);
    v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
    return { world: s.world, before: v.mesh.userData.paint.color.getHexString(), cash: g.state.cash };
  });
  console.log('bay', JSON.stringify(bay));
  await freeze();
  await snap('respray_before', [bay.world.x + 7, 2.6, bay.world.z + 10], [bay.world.x, 0.9, bay.world.z], 50);
  await thaw();
  const res = await page.evaluate(() => {
    const g = window.__game;
    let frames = 0;
    const before = g.state.vehicle.mesh.userData.paint.color.getHexString();
    while (frames < 120) { window.__stepOnce(1 / 30); frames++; if (g.state.vehicle.mesh.userData.paint.color.getHexString() !== before) break; }
    return { frames, after: g.state.vehicle.mesh.userData.paint.color.getHexString(), toast: document.querySelector('#toast')?.textContent };
  });
  console.log('respray', JSON.stringify(res));
  await freeze();
  await snap('respray_after', [bay.world.x + 7, 2.6, bay.world.z + 10], [bay.world.x, 0.9, bay.world.z], 50);
  await thaw();
}

// ---------- C. REPAIR ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => {
    const g = window.__game;
    g.state.cash = 500;
    return window.__giveCar();
  });
  const bay = await page.evaluate(() => {
    const g = window.__game;
    const s = g.shops.shops[1]; // repair
    const v = g.state.vehicle;
    v.pos.set(s.world.x, 0, s.world.z);
    v.heading = 0; v.speed = 0; v.vel.set(0, 0, 0);
    v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
    v.health = 15; v.applyDamageLook();
    return { world: s.world, health: v.health };
  });
  await freeze();
  await snap('repair_before', [bay.world.x + 7, 2.6, bay.world.z + 10], [bay.world.x, 0.9, bay.world.z], 50);
  await thaw();
  const res = await page.evaluate(() => {
    const g = window.__game;
    let frames = 0;
    while (frames < 120) { window.__stepOnce(1 / 30); frames++; if (g.state.vehicle.health === 100) break; }
    return { frames, health: g.state.vehicle.health, toast: document.querySelector('#toast')?.textContent };
  });
  console.log('repair', JSON.stringify(res));
  await freeze();
  await snap('repair_after', [bay.world.x + 7, 2.6, bay.world.z + 10], [bay.world.x, 0.9, bay.world.z], 50);
  await thaw();
}

// ---------- D. GARAGE ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => { const g = window.__game; g.state.cash = 1200; return window.__giveCar(); });
  const bay = await page.evaluate(() => {
    const g = window.__game;
    const s = g.shops.shops[2]; // garage
    const v = g.state.vehicle;
    v.pos.set(s.world.x, 0, s.world.z);
    v.heading = 0; v.speed = 0; v.vel.set(0, 0, 0);
    v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
    return { world: s.world };
  });
  const res = await page.evaluate(() => {
    const g = window.__game;
    const before = g.vehicles.vehicles.length;
    let frames = 0;
    while (frames < 120) { window.__stepOnce(1 / 30); frames++; if (g.vehicles.vehicles.length > before) break; }
    return { frames, count: g.vehicles.vehicles.length, toast: document.querySelector('#toast')?.textContent };
  });
  console.log('garage', JSON.stringify(res));
  await freeze();
  await snap('garage_delivered', [bay.world.x + 7, 3.4, bay.world.z + 11], [bay.world.x, 0.9, bay.world.z + 2], 52);
  await thaw();
}

// ---------- E. TRAFFIC LIGHTS in action ----------
await load('?time=0.5');
{
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 2; g.trafficLights._apply(0.1); });
  await snap('signal_day_ns_green', [4.6, 1.7, -4], [6.2, 3.6, 6.2], 46);
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 12; g.trafficLights._apply(0.1); });
  await snap('signal_day_ew_green', [4.6, 1.7, -4], [6.2, 2.2, 6.2], 46);
  await thaw();
}
await load('?time=0.94');
{
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 2; g.trafficLights._apply(1); });
  await snap('signal_night_ns_green', [4.6, 1.7, -4], [6.2, 3.6, 6.2], 46);
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 12; g.trafficLights._apply(1); });
  await snap('signal_night_ew_green', [4.6, 1.7, -4], [6.2, 2.2, 6.2], 46);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
