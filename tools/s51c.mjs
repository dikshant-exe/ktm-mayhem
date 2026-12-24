// s51c: verify the police steer fix in shots + nakabandi spawn (speed
// maintained INSIDE the step loop) + cow/ped close-ups with correct fields.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4325;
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

// step with the player vehicle's speed held at 12 each tick (setInterval
// can't fire inside a sync loop — the roadblock needs vel>6 during steps)
async function stepHold(n, dt = 0.05) {
  return page.evaluate(([n, dt]) => {
    for (let i = 0; i < n; i++) {
      if (g_state()) { /* noop */ }
      window.__stepOnce(dt);
    }
    function g_state() {}
  }, [n, dt]);
}
// simpler: set speed before each step via inline loop on __game
async function stepDrive(n, dt = 0.05, speed = 12) {
  return page.evaluate(([n, dt, speed]) => {
    const g = window.__game;
    for (let i = 0; i < n; i++) {
      if (g.state.vehicle) { g.state.vehicle.speed = speed; }
      window.__stepOnce(dt);
    }
  }, [n, dt, speed]);
}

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
  await page.screenshot({ path: `shots/s51c_${name}.png` });
  console.log('shot', name);
}

async function enterScooter(z) {
  return page.evaluate(([z]) => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, z);
    g.player.heading = 0;
    const s = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
    if (s) { s.pos.set(1.5, 0, z + 1.5); s.mesh.position.copy(s.pos); }
    return window.__giveCar();
  }, [z]);
}

// ---------- 1. DAY CHASE CLOSE (converged cruisers) ----------
await load('?time=0.5');
await enterScooter(-30);
await page.evaluate(() => window.__game.police.addCrime(3));
await stepDrive(150); // 7.5s at speed — cruisers converge, player moving
await freeze();
const chase = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const cops = g.police.cruisers.map(c => c.pos.toArray().map(n => +n.toFixed(1)));
  return { p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null, heading: v?.heading, cops };
});
console.log('chase', JSON.stringify(chase));
{
  const [px, , pz] = chase.p || [1.5, 0, -40];
  await snap('chase_close_behind', [px + 1.2, 2.7, pz + 8.5], [px - 0.6, 1.2, pz - 12], 62);
  await snap('chase_close_side', [px - 10, 2.0, pz - 3], [px, 1.1, pz + 1], 55);
}
await thaw();

// ---------- 2. NIGHT CHASE CLOSE (lightbar) ----------
await load('?time=0.93');
await enterScooter(-30);
await page.evaluate(() => window.__game.police.addCrime(3));
await stepDrive(150);
await freeze();
const nchase = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const cops = g.police.cruisers.map(c => c.pos.toArray().map(n => +n.toFixed(1)));
  return { p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null, cops };
});
console.log('night chase', JSON.stringify(nchase));
{
  const [px, , pz] = nchase.p || [1.5, 0, -40];
  await snap('chase_night_close', [px + 1.0, 2.6, pz + 8], [px - 0.5, 1.3, pz - 12], 62);
}
await thaw();

// ---------- 3. NAKABANDI (speed held during steps so it can spawn) ----------
await load('?time=0.5');
await enterScooter(-30);
await page.evaluate(() => window.__game.police.addCrime(4.5));
await stepDrive(280); // 14s — roadblock should spawn ahead on the road
await freeze();
const rb = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  return {
    p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null,
    rb: g.police.roadblock ? { cx: g.police.roadblock.cx, cz: g.police.roadblock.cz, vertical: g.police.roadblock.vertical } : null,
  };
});
console.log('nakabandi', JSON.stringify(rb));
{
  const [px, , pz] = rb.p || [1.5, 0, -60];
  const look = rb.rb ? [rb.rb.cx, 1.3, rb.rb.cz] : [px, 1.3, pz - 25];
  const dist = rb.rb ? Math.hypot(rb.rb.cx - px, rb.rb.cz - pz) : 25;
  const d = Math.min(dist, 30);
  await snap('nakabandi_ahead', [px + 1.2, 3.2, pz + Math.min(9, d)], look, 60);
}
await thaw();

// ---------- 4. COW close-up (nearest cow to the plaza) ----------
await load('?time=0.5');
await freeze();
const cow = await page.evaluate(() => {
  const g = window.__game;
  const list = g.cows.cows || [];
  let best = null, bd = 1e9;
  for (const c of list) {
    const gp = c.group || c.mesh;
    if (!gp) continue;
    const d = Math.hypot(gp.position.x, gp.position.z);
    if (d < bd) { bd = d; best = gp.position.toArray().map(n => +n.toFixed(1)); }
  }
  return best;
});
console.log('cow', cow);
if (cow) await snap('cow_close', [cow[0] - 4.2, 2.4, cow[2] + 3.4], [cow[0], 1.5, cow[2]], 55);
await thaw();

// ---------- 5. PED close-up (model field) ----------
await load('?time=0.5');
await freeze();
const ped = await page.evaluate(() => {
  const g = window.__game;
  const list = g.peds.peds || [];
  let best = null, bd = 1e9;
  for (const p of list) {
    if (!p.model?.position) continue;
    const d = Math.hypot(p.model.position.x, p.model.position.z);
    if (d < bd) { bd = d; best = p.model.position.toArray().map(n => +n.toFixed(1)); }
  }
  return best;
});
console.log('ped', ped);
if (ped) await snap('ped_close', [ped[0] - 3.2, 1.8, ped[2] + 2.6], [ped[0], 1.5, ped[2]], 58);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
