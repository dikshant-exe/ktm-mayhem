// s41 fresh-eyes sweep. Scenes never judged as THEMSELVES:
//   A. The three drive-in shop workshops (paint/repair/garage) — s7 judged
//      their rings, s24 the chai pasal; the workshop buildings, signs and
//      aprons never got a close look. Includes a noon sign-glow check
//      (the s12/s22 daylight-glow bug class).
//   B. The busted arrest beat (s40 added cruiser+constable tableau — never
//      photographed).
//   C. Generic-block courtyard interiors (never seen from inside).
//   D. Thamel -> outskirts transition down a street (block character change).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4293;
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
  await page.screenshot({ path: `shots/s41_${name}.png` });
  console.log('shot', name);
}

// ---------- A. shop workshops ----------
await load('?time=0.5');
{
  await freeze();
  const spots = await page.evaluate(() => {
    const g = window.__game;
    // clear a ~30m bubble of ambient traffic around each shop so close shots
    // are not photobombed (s38 spawnClean pattern)
    for (const s of g.shops.shops) {
      for (const v of g.vehicles.vehicles) {
        if (v.kind === 'scooter') continue;
        if (Math.hypot(v.pos.x - s.world.x, v.pos.z - s.world.z) < 26) { v.pos.set(150, 0, v.pos.z); v.mesh.position.copy(v.pos); }
      }
    }
    return g.shops.shops.map(s => ({ kind: s.def.kind, p: [s.pos.x, s.pos.z], w: [s.world.x, s.world.z] }));
  });
  console.log('shops', JSON.stringify(spots));
  for (const s of spots) {
    const [sx, sz] = s.p;
    // 3/4 from across the road, sign+facade+apron in frame
    await snap(`shop_${s.kind}_34`, [sx - 7.5, 4.2, sz + 13], [sx, 2.0, sz - 0.5], 55);
    // straight-on from the bay
    await snap(`shop_${s.kind}_front`, [sx, 1.8, sz + 11], [sx, 2.4, sz - 0.5], 60);
  }
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  const spots = await page.evaluate(() => window.__game.shops.shops.map(s => [s.pos.x, s.pos.z]));
  const [px, pz] = spots[2]; // garage at night
  await snap('shop_garage_night', [px - 6.5, 3.6, pz + 12], [px, 2.2, pz - 0.5], 55);
  const [rx, rz] = spots[0]; // paint at night
  await snap('shop_paint_night', [rx + 6.5, 3.6, rz + 12], [rx, 2.2, rz - 0.5], 55);
  await thaw();
}

// ---------- B. busted arrest beat ----------
await load('?time=0.5');
{
  // force the tableau: stars, on foot, cruiser parked nose-in 4m away,
  // then step police.update until bustedSeq engages
  const st = await page.evaluate(() => {
    const g = window.__game;
    g.police.wanted = 60; // 2+ stars
    if (g.police.onWantedChange) g.police.onWantedChange(g.police.stars);
    const p = g.player.pos;
    p.set(0, 0, 30); g.state.vehicle = null; g.state.mode = 'walk';
    // cruisers spawn inside police.update — tick it until the fleet exists
    for (let i = 0; i < 20 && g.police.cruisers.length < 3; i++) g.police.update(1 / 30, g.player.pos, null);
    const c = g.police.cruisers[0];
    c.pos.set(2.5, 0, 33.5); c.heading = Math.PI; c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
    for (const o of g.police.cruisers) if (o !== c) { o.pos.set(150, 0, 150); o.mesh.position.copy(o.pos); }
    return { n: g.police.cruisers.length };
  });
  await page.evaluate(() => {
    const g = window.__game;
    for (let i = 0; i < 90; i++) g.police.update(1 / 30, g.player.pos, null);
  });
  const st2 = await page.evaluate(() => {
    const g = window.__game;
    return { seq: g.police.bustedSeq, cruiser: !!g.police.bustedCruiser, rigs: g.police._bustedRigs.length };
  });
  console.log('busted state', JSON.stringify(st), JSON.stringify(st2));
  await freeze();
  // re-place player pos after any snap, then shoot the tableau
  await page.evaluate(() => { const g = window.__game; g.player.pos.set(0, 0, 30); });
  await snap('busted_beat_day', [0, 1.9, 26.5], [1.2, 1.2, 33.5], 58);
  await thaw();
}
await load('?time=0.93');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.police.wanted = 60; if (g.police.onWantedChange) g.police.onWantedChange(g.police.stars);
    g.player.pos.set(0, 0, 30); g.state.vehicle = null; g.state.mode = 'walk';
    for (let i = 0; i < 20 && g.police.cruisers.length < 3; i++) g.police.update(1 / 30, g.player.pos, null);
    const c = g.police.cruisers[0];
    c.pos.set(2.5, 0, 33.5); c.heading = Math.PI; c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
    for (const o of g.police.cruisers) if (o !== c) { o.pos.set(150, 0, 150); o.mesh.position.copy(o.pos); }
    for (let i = 0; i < 90; i++) g.police.update(1 / 30, g.player.pos, null);
  });
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.player.pos.set(0, 0, 30); });
  await snap('busted_beat_night', [0, 1.9, 26.5], [1.2, 1.2, 33.5], 58);
  await thaw();
}

// ---------- C. generic-block courtyard interiors ----------
await load('?time=0.5');
{
  await freeze();
  // block centres sit at ±23 offsets from the road grid; pick two outskirts
  // generic blocks well away from Thamel/plaza
  for (const [bx, bz, tag] of [[-69, 69, 'nw'], [115, -69, 'se']]) {
    // eye-level inside the courtyard looking across it, then a high look-down
    await snap(`courtyard_${tag}_eye`, [bx, 1.7, bz + 8], [bx, 2.0, bz - 10], 70);
    await snap(`courtyard_${tag}_high`, [bx + 12, 16, bz + 12], [bx, 1.5, bz - 4], 60);
  }
  await thaw();
}

// ---------- D. Thamel -> outskirts transition ----------
await load('?time=0.5');
{
  await freeze();
  // south road x=0 from the plaza edge toward the far outskirts
  await snap('transition_south', [1.5, 6.0, 55], [0, 3, -140], 58);
  // east road z=0 heading out
  await snap('transition_east', [55, 6.0, 1.5], [140, 3, 0], 58);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
